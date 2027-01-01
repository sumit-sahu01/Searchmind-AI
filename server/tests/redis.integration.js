import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { redis } from "../src/services/redis.js";
import { Worker } from "bullmq";
import { enqueue, status, closeQueue, queueName } from "../src/jobs/queue.js";
import { increment, reserve } from "../src/middleware/budget.js";
import { Conversation } from "../src/models/index.js";
import { persist, read, remove, list } from "../src/services/history.js";
import request from "supertest";
import { randomUUID } from "node:crypto";
if (
  !/^redis:\/\/127\.0\.0\.1:\d+\/15$/.test(process.env.REDIS_URL) ||
  process.env.NODE_ENV !== "test"
)
  throw Error("Only use disposable loopback Redis DB 15");
let worker, connection;
try {
  if (redis.status !== "ready")
    await once(redis, "ready", { signal: AbortSignal.timeout(5000) });
  const counter = randomUUID();
  assert.equal(
    new Set(
      await Promise.all(
        Array.from({ length: 20 }, () => increment(counter, 5)),
      ),
    ).size,
    20,
  );
  const owner = new Conversation().id,
    req = { owner, query: {} };
  const release = await reserve(owner);
  assert.ok(await redis.get("sm:{slots}:lock:" + owner));
  release();
  const row = new Conversation({ userId: owner, title: "Check" });
  await persist(req, row);
  assert.equal((await read(req, row.id)).title, "Check");
  assert.equal((await list(req, false)).conversations.length, 1);
  await remove(req, row.id);
  await assert.rejects(read(req, row.id));
  const { app } = await import("../src/app.js");
  await request(app).get("/api/auth/me").expect(200);
  connection = redis.duplicate({
    maxRetriesPerRequest: null,
    enableOfflineQueue: true,
    commandTimeout: undefined,
  });
  worker = new Worker(
    queueName,
    async (job) => ({ date: job.data.date, requests: 0 }),
    { connection },
  );
  const job = await enqueue("2026-01-01");
  assert.equal((await enqueue("2026-01-01")).id, job.id);
  for (let i = 0; i < 12; i++) {
    if ((await status(job.id)).status === "completed") break;
    await wait(300);
  }
  assert.equal((await status(job.id)).status, "completed");
  redis.disconnect();
  await request(app).get("/api/auth/me").expect(503);
  console.log(
    "PASS Redis counters, locks, guest CRUD, request limits and BullMQ job lifecycle",
  );
} finally {
  await worker?.close();
  connection?.disconnect();
  await closeQueue();
  redis.disconnect();
}
