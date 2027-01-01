import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { app } from "../src/app.js";
import { origin } from "../src/config/env.js";
import { Session, User, Usage, Conversation } from "../src/models/index.js";
import { parseAnswer } from "../src/utils/prompt.js";
import { normalize } from "../src/services/tavily.service.js";
import { fail } from "../src/middleware/errors.js";
process.env.GUEST_DAILY_SEARCH_LIMIT = "5";
const client = () =>
  request
    .agent(app)
    .timeout(3000)
    .set("Origin", origin)
    .set("X-SearchMind", "1");
const provider = {
  model: "unit",
  check() {},
  async answer(q, m, s, signal, emit) {
    emit("draft");
    return { content: q + " " + m.length };
  },
  async rewrite(q, m) {
    return m[0].content + " " + q;
  },
};
app.locals.provider = provider;
const query = { question: "First", searchMode: "ai" };
const post = (c, body = query) => c.post("/api/search").send(body);
test("health and CSRF", async () => {
  await request(app).get("/api/health").expect(200);
  await request(app).post("/api/search").send(query).expect(403);
});
test("invalid cookie", () =>
  client().get("/api/auth/me").set("Cookie", "session=invalid").expect(401));
test("invalid input", async () => {
  for (const question of ["", {}, "a".repeat(501)])
    await post(client(), { question }).expect(400);
  await client().get("/api/conversations/bad").expect(400);
});
test("register, login, protected ownership and logout", async (t) => {
  Object.defineProperty(mongoose.connection, "readyState", {
    value: 1,
    configurable: true,
  });
  t.after(() => {
    delete mongoose.connection.readyState;
  });
  let account;
  t.mock.method(Session, "create", async (row) => row);
  t.mock.method(Session, "exists", async () => true);
  t.mock.method(Session, "updateOne", async () => ({}));
  t.mock.method(User, "create", async (data) => (account = new User(data)));
  t.mock.method(User, "findOne", () => ({ select: async () => account }));
  t.mock.method(User, "findById", async (id) =>
    account.id === id ? account : null,
  );
  const c = client(),
    data = { name: "Test", email: "test@example.org", password: "abcdefghij" };
  const r = await c.post("/api/auth/register").send(data).expect(201);
  assert.ok(r.headers["set-cookie"][0].includes("HttpOnly"));
  assert.equal(r.body.user.passwordHash, undefined);
  assert.ok(await bcrypt.compare(data.password, account.passwordHash));
  await c
    .post("/api/auth/login")
    .send({ ...data, password: "wrong pass" })
    .expect(401);
  await c.post("/api/auth/login").send(data).expect(200);
  assert.equal((await c.get("/api/auth/me")).body.user.email, data.email);
  t.mock.method(Usage, "findOneAndUpdate", async () => ({ requestCount: 1 }));
  t.mock.method(Conversation.prototype, "save", async function () {
    return this;
  });
  const row = (await post(c).expect(200)).body.conversation;
  t.mock.method(Conversation, "findOne", (filter) => ({
    lean: async () => {
      assert.equal(filter.userId, account.id);
      return null;
    },
  }));
  await c.get("/api/conversations/" + row._id).expect(404);
  await c.post("/api/auth/logout").expect(200);
  assert.equal((await c.get("/api/auth/me")).body.user, null);
});
test("history, scoped access, contextual follow-up, regeneration, saved and deletion", async () => {
  const c = client();
  const id = (await post(c).expect(200)).body.conversation._id;
  const path = "/api/conversations/" + id;
  await client().get(path).expect(404);
  await client().delete(path).expect(404);
  app.locals.retrieve = async (q) => {
    assert.equal(q, "First more");
    return [];
  };
  const follow = await c
    .post("/api/search/follow-up")
    .send({ question: "more", conversationId: id, searchMode: "web" })
    .expect(200);
  assert.equal(follow.body.conversation.messages.at(-1).content, "more 2");
  const redo = await c
    .post("/api/search/regenerate")
    .send({ conversationId: id, searchMode: "ai" })
    .expect(200);
  assert.equal(redo.body.conversation.messages.length, 4);
  await c.patch(path).send({ title: "New" }).expect(200);
  await c
    .patch(path + "/save")
    .send({ isSaved: true })
    .expect(200);
  assert.equal(
    (await c.get("/api/conversations/saved")).body.conversations[0].title,
    "New",
  );
  await c.delete(path).expect(200);
  await c.get(path).expect(404);
  await post(c).expect(200);
  await c.delete("/api/conversations").expect(200);
  assert.deepEqual((await c.get("/api/conversations")).body.conversations, []);
});
test("stream frames", async () => {
  const r = await post(client())
    .set("Accept", "application/x-ndjson")
    .expect(200);
  assert.equal(JSON.parse(r.text.split("\n")[0]).partial, "draft");
});
test("URL normalization and citation bounds", () => {
  const s = normalize(
    [
      "https://example.org",
      "https://example.org/#test",
      "javascript:alert(1)",
    ].map((url) => ({ url, content: "Test" })),
  );
  assert.equal(s.length, 1);
  assert.equal(parseAnswer("Text [1, 99][0]", s).content, "Text [1]");
});
test("provider failure without silent fallback", async () => {
  app.locals.retrieve = async () => {
    throw fail(503, "Unavailable", "WEB");
  };
  const r = await post(client(), { ...query, searchMode: "web" }).expect(503);
  assert.equal(r.body.code, "WEB");
});
test("daily budget", async () => {
  process.env.GUEST_DAILY_SEARCH_LIMIT = "1";
  const c = client();
  await post(c).expect(200);
  const r = await post(c).expect(429);
  assert.match(r.body.error, /Daily/);
  assert.ok(
    +r.headers["retry-after"] > 0 && +r.headers["retry-after"] <= 86400,
  );
});
test("rate limiting by IP", async () => {
  const c = client();
  for (let i = 0; i < 16; i++) {
    const r = await post(c, { question: "" });
    if (r.status === 429) {
      assert.equal(r.body.code, "RATE_LIMIT");
      assert.ok(+r.headers["retry-after"] > 0);
      return;
    }
    assert.equal(r.status, 400);
  }
  assert.fail("Expected IP throttling");
});
test("origin fallback only when Origin absent, custom header always required", async () => {
  const send = () =>
    request(app)
      .post("/api/auth/logout")
      .set("Referer", origin + "/thread");
  await send().expect(403);
  await send().set("X-SearchMind", "1").expect(200);
  for (const bad of [
    "null",
    "https://another.vercel.app",
    origin + ".example.org",
  ]) {
    await send().set("X-SearchMind", "1").set("Origin", bad).expect(403);
  }
});
