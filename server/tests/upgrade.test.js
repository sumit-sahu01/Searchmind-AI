import { describe, it, expect, vi, afterEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import SwaggerParser from "@apidevtools/swagger-parser";
import { app } from "../src/app.js";
import { specification } from "../src/routes/docs.js";
import { User, Session } from "../src/models/index.js";
import { origin } from "../src/config/env.js";
import { normalizeKey, publicResults, hash } from "../src/services/redis.js";
import { createLLM } from "../src/services/llm.js";
import { normalize } from "../src/services/tavily.service.js";
import { rewriteSchema } from "../src/prompts/index.js";
import { cursorFilter } from "../src/services/history.js";
import { reserve } from "../src/middleware/budget.js";
import { fail } from "../src/middleware/errors.js";
const client = () =>
  request.agent(app).set("Origin", origin).set("X-SearchMind", "1");
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  delete mongoose.connection.readyState;
});
describe("session lifecycle", () => {
  function db() {
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 1,
      configurable: true,
    });
    let row, account;
    vi.spyOn(User, "create").mockImplementation(
      async (data) => (account = new User(data)),
    );
    vi.spyOn(User, "findById").mockImplementation(async () => account);
    vi.spyOn(Session, "create").mockImplementation(
      async (data) => (row = data),
    );
    vi.spyOn(Session, "exists").mockImplementation(async () => !row.revokedAt);
    vi.spyOn(Session, "findOneAndUpdate").mockImplementation(
      async (filter, change) => {
        if (
          row.revokedAt ||
          row.tokenHash !== filter.tokenHash ||
          String(row._id) !== filter._id
        )
          return null;
        Object.assign(row, change.$set);
        return row;
      },
    );
    vi.spyOn(Session, "updateOne").mockImplementation(async () => {
      row.revokedAt = new Date();
    });
    return { row: () => row, account: () => account };
  }
  const account = {
    name: "Sam",
    email: "sam@example.org",
    password: "unique-example",
  };
  it("rotates a hashed secret, detects reuse and revokes active access", async () => {
    const state = db(),
      agent = client();
    const r = await agent.post("/api/auth/register").send(account).expect(201);
    const cookie = r.headers["set-cookie"]
      .find((c) => c.startsWith("refresh="))
      .split(";")[0];
    expect(state.row().tokenHash).toBe(hash(cookie.slice(8)));
    await agent.post("/api/auth/refresh").expect(200);
    expect(state.row().tokenHash).not.toBe(hash(cookie.slice(8)));
    await agent.get("/api/auth/me").expect(200);
    await client().post("/api/auth/refresh").set("Cookie", cookie).expect(401);
    await agent.get("/api/auth/me").expect(401);
  });
  it("limits admin operations by current database role and revokes logout", async () => {
    const state = db(),
      agent = client();
    await agent
      .post("/api/auth/register")
      .send({ ...account, role: "admin" })
      .expect(400);
    await agent.post("/api/auth/register").send(account).expect(201);
    await agent.get("/api/admin/metrics").expect(403);
    state.account().role = "admin";
    await agent.get("/api/admin/metrics").expect(200);
    await agent.post("/api/admin/jobs").send({ date: "invalid" }).expect(400);
    await agent.post("/api/auth/logout").expect(200);
    expect(state.row().revokedAt).toBeTruthy();
  });
  it("revokes all active sessions only for the signed-in account", async () => {
    const state = db(),
      agent = client();
    const revoke = vi
      .spyOn(Session, "updateMany")
      .mockResolvedValue({ modifiedCount: 1 });
    await client().post("/api/auth/logout-all").expect(401);
    expect(revoke).not.toHaveBeenCalled();
    await agent.post("/api/auth/register").send(account).expect(201);
    await agent.post("/api/auth/logout-all").expect(200);
    expect(revoke).toHaveBeenCalledWith(
      { userId: state.account().id, revokedAt: null },
      { $set: { revokedAt: expect.any(Date) } },
    );
    expect((await agent.get("/api/auth/me").expect(200)).body.user).toBeNull();
  });
  it("does not silently start a guest session when access expires", async () => {
    const r = await client()
      .get("/api/auth/me")
      .set("Cookie", "refresh=present")
      .expect(401);
    expect(r.body.code).toBe("ACCESS_EXPIRED");
    expect(r.headers["set-cookie"]).toBeUndefined();
  });
  it("does not issue cookies or expose database details on duplicate email", async () => {
    db();
    User.create.mockRejectedValueOnce(
      Object.assign(Error("private index details"), { code: 11000 }),
    );
    const r = await client()
      .post("/api/auth/register")
      .send(account)
      .expect(409);
    expect(r.headers["set-cookie"]).toBeUndefined();
    expect(r.text).not.toContain("private index details");
  });
  it("blocks guest admin requests and invalid refresh tokens", async () => {
    await client().get("/api/admin/metrics").expect(401);
    await client()
      .post("/api/auth/refresh")
      .set("Cookie", "refresh=invalid")
      .expect(401);
  });
});
it("validates OpenAPI and serves Swagger UI in development", async () => {
  await SwaggerParser.validate(structuredClone(specification));
  await client().get("/api/docs/").expect(200);
});
it("rejects oversized bodies, operator injection and invalid limits", async () => {
  await client()
    .post("/api/search")
    .send({ question: "a".repeat(13000) })
    .expect(413);
  await client()
    .post("/api/auth/login")
    .send({ email: { $ne: null }, password: "12345678" })
    .expect(400);
  await client().get("/api/conversations?limit=200").expect(400);
  expect(() => cursorFilter("garbage")).toThrow();
});
it("denies duplicate concurrent searches", async () => {
  const release = await reserve("test");
  await expect(reserve("test")).rejects.toMatchObject({ status: 429 });
  release();
});
it("rejects private addresses and malformed tool outputs", () => {
  expect(
    normalize(
      ["http://127.0.0.1", "http://[::1]", "http://localhost"].map((url) => ({
        url,
        content: "test",
      })),
    ),
  ).toHaveLength(0);
  expect(
    rewriteSchema.safeParse({ query: "abc", url: "unexpected" }).success,
  ).toBe(false);
});
it("limits public caching to approved queries and coalesces identical misses", async () => {
  vi.stubEnv("PUBLIC_CACHE_QUERIES", "public test");
  const cache = new Map();
  const client = {
    get: async (k) => cache.get(k),
    set: async (k, v) => {
      cache.set(k, v);
      return true;
    },
    eval: async () => 1,
  };
  const load = vi.fn(async () => [1]);
  expect(normalizeKey("  PUBLIC   test  ")).toBe("public test");
  await Promise.all([
    publicResults("public test", load, client),
    publicResults("PUBLIC TEST", load, client),
  ]);
  await publicResults("public test", load, client);
  expect(load).toHaveBeenCalledTimes(1);
  await publicResults("private", load, client);
  await publicResults("private", load, client);
  expect(load).toHaveBeenCalledTimes(3);
});
it("falls back only before streaming", async () => {
  const backup = {
    model: "backup",
    answer: vi.fn(async () => ({ content: "ok" })),
  };
  const first = {
    model: "primary",
    answer: async () => {
      throw fail(503, "down", "GEMINI");
    },
  };
  const llm = createLLM(first, backup);
  const args = ["q", [], [], new AbortController().signal, () => {}];
  expect((await llm.answer(...args)).model).toBe("backup");
  first.answer = async (...params) => {
    params[4]("partial");
    throw fail(503, "down", "GEMINI");
  };
  await expect(llm.answer(...args)).rejects.toThrow("down");
  expect(backup.answer).toHaveBeenCalledTimes(1);
});
it("fails closed for Redis budgets but bypasses an optional cache outage", async () => {
  const { required } = await import("../src/services/redis.js");
  const down = async () => {
    throw Error("offline");
  };
  await expect(required(down)).rejects.toMatchObject({ status: 503 });
  vi.stubEnv("PUBLIC_CACHE_QUERIES", "allowed");
  expect(
    await publicResults("allowed", async () => ["fresh"], {
      get: down,
      set: down,
    }),
  ).toEqual(["fresh"]);
});
it("paginates by timestamp then ID, including equal timestamps", async () => {
  const { list, persist } = await import("../src/services/history.js");
  const owner = new mongoose.Types.ObjectId().toString(),
    req = { owner, query: { limit: "1" } };
  const { Conversation } = await import("../src/models/index.js");
  for (const title of ["A", "B"])
    await persist(req, new Conversation({ userId: owner, title }));
  const a = await list(req, false);
  req.query.cursor = a.nextCursor;
  const b = await list(req, false);
  expect(a.conversations[0]._id).not.toEqual(b.conversations[0]._id);
  expect(b.nextCursor).toBeNull();
});
it("never trusts a client supplied forwarding header in direct development", async () => {
  const result = await client()
    .get("/api/health")
    .set("X-Forwarded-For", "192.0.2.1");
  expect(result.headers["x-request-id"]).toBeTruthy();
  expect(app.get("trust proxy")).toBe(0);
});
it("avoids leaking exception messages", async () => {
  const { errors } = await import("../src/middleware/errors.js");
  const response = {
    locals: {},
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  errors(Error("internal detail"), { id: "test" }, response);
  expect(response.json.mock.calls[0][0]).toMatchObject({
    code: "INTERNAL",
    requestId: "test",
  });
  expect(JSON.stringify(response.json.mock.calls)).not.toContain(
    "internal detail",
  );
});
it("checks every API router operation against the published OpenAPI paths", () => {
  const routes = [];
  function walk(stack, prefix) {
    for (const layer of stack) {
      if (layer.route)
        for (const method of Object.keys(layer.route.methods))
          routes.push(
            method + " " + prefix + layer.route.path.replace(":id", "{id}"),
          );
    }
  }
  walk(app.router.stack, "");
  const routers = app.router.stack.filter((l) => l.handle?.stack);
  for (const root of routers) {
    walk(root.handle.stack, "/api");
    for (const child of root.handle.stack.filter((l) => l.handle?.stack))
      walk(child.handle.stack, "/api/admin");
  }
  const docs = Object.entries(specification.paths).flatMap(([path, ops]) =>
    Object.keys(ops).map((m) => m + " " + path),
  );
  expect(routes.sort()).toEqual(docs.sort());
});

it("keeps liveness separate from readiness without account storage", async () => {
  await client()
    .get("/api/health")
    .expect(200, { ok: true, database: "offline" });
  await client().get("/api/ready").expect(503, { ok: false });
});
it("terminates a failed stream with a safe error and saves no partial answer", async () => {
  const agent = client();
  app.locals.provider = {
    check() {},
    model: "test",
    async answer(...args) {
      args[4]("draft");
      throw Error("private provider details");
    },
  };
  try {
    const r = await agent
      .post("/api/search")
      .set("Accept", "application/x-ndjson")
      .send({ question: "Example", searchMode: "ai" })
      .expect(200);
    const frames = r.text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(frames).toEqual([
      { partial: "draft" },
      expect.objectContaining({
        code: "INTERNAL",
        requestId: expect.any(String),
      }),
    ]);
    expect(r.text).not.toContain("private provider details");
    expect((await agent.get("/api/conversations")).body.conversations).toEqual(
      [],
    );
  } finally {
    delete app.locals.provider;
  }
});
