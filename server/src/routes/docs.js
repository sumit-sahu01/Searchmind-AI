import swagger from "swagger-ui-express";
import { Router } from "express";
import { z } from "zod";
import { bodies } from "../middleware/validation.js";
import { production, limit } from "../config/env.js";
const string = { type: "string" },
  bool = { type: "boolean" },
  number = { type: "integer" };
const array = (items) => ({ type: "array", items });
const object = (properties) => ({ type: "object", properties });
const source = object({
  sourceId: number,
  title: string,
  url: string,
  domain: string,
  snippet: string,
});
const message = object({
  role: string,
  content: string,
  searchMode: string,
  model: string,
  createdAt: string,
  suggestions: array(string),
  sources: array(source),
});
const summary = {
  _id: string,
  title: string,
  isSaved: bool,
  updatedAt: string,
};
const thread = object({
  conversation: object({
    ...summary,
    messages: array(message),
    createdAt: string,
    userId: string,
  }),
});
const account = object({
  user: {
    anyOf: [
      object({ id: string, name: string, email: string, role: string }),
      { type: "null" },
    ],
  },
});
const ok = object({ ok: bool });
const job = object({
  id: string,
  status: string,
  attempts: number,
  result: object({ date: string, requests: number, identities: number }),
});
const schemas = {
  ok,
  account,
  thread,
  job,
  history: object({
    conversations: array(object(summary)),
    nextCursor: { type: ["string", "null"] },
  }),
  health: object({ ok: bool, database: string }),
  metrics: object({
    metrics: { type: "object", additionalProperties: { type: "number" } },
    uptime: { type: "number" },
  }),
  spec: { type: "object" },
};
const paths = {};
const sampleId = "675120000000000000000001";
const values = {
  name: "Sam",
  email: "sam@example.org",
  password: "<private password>",
  question: "Explain DevOps",
  searchMode: "ai",
  conversationId: sampleId,
  isSaved: true,
  title: "Notes",
  date: "2026-01-01",
};
const examples = {
  ok: { ok: true },
  account: {
    user: { id: sampleId, name: "Sam", role: "user", email: values.email },
  },
  thread: {
    conversation: {
      _id: sampleId,
      title: "Notes",
      messages: [
        { role: "user", content: values.question },
        { role: "assistant", content: "<generated answer>" },
      ],
    },
  },
  history: { conversations: [], nextCursor: null },
  job: { id: "usage-2026-01-01", status: "waiting" },
  metrics: { uptime: 12, metrics: { requests: 1 } },
  health: { ok: true, database: "connected" },
  spec: { openapi: "3.1.0" },
};
function add(method, path, summary, kind, auth = "session", status = 200) {
  const full = "/api" + path.replace(":id", "{id}");
  const parameters = [];
  if (path.includes(":id"))
    parameters.push({
      name: "id",
      in: "path",
      required: true,
      schema: string,
      example: kind === "job" ? examples.job.id : sampleId,
    });
  if (kind === "history")
    parameters.push(
      {
        name: "limit",
        in: "query",
        schema: { type: "integer", minimum: 1, maximum: 50, default: 25 },
      },
      { name: "cursor", in: "query", schema: string },
    );
  if (method !== "get")
    parameters.push({
      in: "header",
      name: "X-SearchMind",
      required: true,
      schema: { type: "string", enum: ["1"] },
      example: "1",
    });
  const responses = {
    [status]: {
      description: "Success",
      content: {
        "application/json": {
          schema: schemas[kind],
          example: path.startsWith("/auth/logout")
            ? { user: null }
            : examples[kind],
        },
      },
    },
  };
  if (path.startsWith("/search"))
    responses[status].content["application/x-ndjson"] = {
      schema: string,
      example: '{"partial":"draft"}\n{"conversation":{"messages":[]}}\n',
    };
  for (const error of [400, 401, 403, 404, 409, 413, 429, 500, 502, 503, 504]) {
    responses[error] = {
      description: "Request failed",
      content: {
        "application/json": {
          schema: object({ error: string, code: string, requestId: string }),
          example: {
            error: "Request failed",
            code: "REQUEST_FAILED",
            requestId: "<request ID>",
          },
        },
      },
    };
    if (error === 429)
      responses[error].headers = {
        "Retry-After": { schema: number, description: "Seconds until retry" },
      };
  }
  const rule = bodies[path];
  const spec = {
    summary,
    parameters,
    responses,
    security:
      auth === "public"
        ? []
        : auth === "guest"
          ? [{}, { session: [] }]
          : [{ [auth]: [] }],
  };
  if (rule && ["patch", "post"].includes(method)) {
    const schema = z.toJSONSchema(rule, { io: "input" });
    const example = Object.fromEntries(
      Object.keys(schema.properties)
        .filter((k) => path !== "/search" || k !== "conversationId")
        .map((k) => [k, values[k]]),
    );
    spec.requestBody = {
      required: true,
      content: { "application/json": { schema, example } },
    };
  }
  paths[full] ??= {};
  paths[full][method] = spec;
}
add("get", "/health", "Liveness and database status", "health", "public");
add("get", "/ready", "Readiness (503 while degraded)", "ok", "public");
add("get", "/openapi.json", "OpenAPI contract", "spec", "public");
add(
  "post",
  "/auth/register",
  "Register a regular user",
  "account",
  "public",
  201,
);
add("post", "/auth/login", "Create a session", "account", "public");
add(
  "post",
  "/auth/logout",
  "Revoke current session and clear cookies",
  "account",
  "public",
);
add("post", "/auth/logout-all", "Revoke all account sessions", "account");
add("post", "/auth/refresh", "Rotate refresh token", "ok", "refresh");
add("get", "/auth/me", "Current user or guest", "account", "guest");
for (const [path, title] of [
  ["", "New search"],
  ["/follow-up", "Append question"],
  ["/regenerate", "Replace latest answer"],
])
  add("post", "/search" + path, title, "thread", "guest");
for (const path of ["", "/saved"])
  add(
    "get",
    "/conversations" + path,
    path ? "Saved history" : "History",
    "history",
    "guest",
  );
add("get", "/conversations/:id", "Read owned thread", "thread", "guest");
add("patch", "/conversations/:id", "Rename owned thread", "thread", "guest");
add("patch", "/conversations/:id/save", "Set bookmark", "thread", "guest");
add("delete", "/conversations/:id", "Delete owned thread", "ok", "guest");
add("delete", "/conversations", "Clear owned history", "ok", "guest");
add("get", "/admin/metrics", "Admin only - process metrics", "metrics");
add(
  "post",
  "/admin/jobs",
  "Admin only - queue usage rollup",
  "job",
  "session",
  202,
);
add("get", "/admin/jobs/:id", "Admin only - job status", "job");
export const specification = {
  openapi: "3.1.0",
  info: {
    title: "SearchMind AI",
    version: "2.0.0",
    description: `Mutations require configured browser Origin or same-origin Referer and X-SearchMind. Guest sessions are issued automatically. Global ${limit("GLOBAL_RPM", 100)}/min per IP except probes. Login and registration share 12/15 min. Searches ${limit("SEARCH_RPM", 15)}/min/IP and ${limit("USER_RPM", 12)}/min/identity. Guest/user daily ${limit("GUEST_DAILY_SEARCH_LIMIT", 5)}/${limit("DAILY_SEARCH_LIMIT", 20)}. Search streams replace drafts with a final conversation or error frame.`,
  },
  paths,
  components: {
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "session" },
      refresh: { type: "apiKey", in: "cookie", name: "refresh" },
    },
  },
};
export const docs = Router();
docs.get("/openapi.json", (req, res) => res.json(specification));
if (!production)
  docs.use(
    "/docs",
    swagger.serve,
    swagger.setup(specification, {
      swaggerOptions: { supportedSubmitMethods: [], validatorUrl: null },
    }),
  );
