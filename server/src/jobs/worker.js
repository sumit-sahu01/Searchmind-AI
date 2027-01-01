import { Worker } from "bullmq";
import mongoose from "mongoose";
import { z } from "zod";
import { queueName, enabled } from "./queue.js";
import { Usage } from "../models/index.js";
import { redis } from "../services/redis.js";
import { event, metrics } from "../services/metrics.js";
if (!enabled || !process.env.MONGODB_URI)
  throw Error("Configure Atlas, Redis and ENABLE_JOBS");
await mongoose.connect(process.env.MONGODB_URI, {
  autoCreate: false,
  autoIndex: false,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 15000,
});
const connection = redis.duplicate({
  maxRetriesPerRequest: null,
  enableOfflineQueue: true,
  commandTimeout: undefined,
});
connection.on("error", () => event({ category: "worker_connection" }));
const worker = new Worker(
  queueName,
  async (job) => {
    const date = z.iso.date().parse(job.data.date);
    // Read-only aggregation can be repeated without duplicating any writes.
    const [row] = await Usage.aggregate([
      { $match: { date } },
      {
        $group: {
          _id: null,
          requests: { $sum: "$requestCount" },
          identities: { $sum: 1 },
        },
      },
    ]).option({ maxTimeMS: 10000 });
    return {
      date,
      requests: row?.requests || 0,
      identities: row?.identities || 0,
    };
  },
  { connection, concurrency: 2 },
);
worker.on("completed", (job) => event({ job: job.id, status: "completed" }));
worker.on("failed", (job) => {
  metrics.jobFailures++;
  event({ job: job?.id, status: "failed", attempts: job?.attemptsMade });
});
worker.on("error", () => event({ category: "worker_error" }));
async function stop() {
  await worker.close();
  connection.disconnect();
  redis.disconnect();
  await mongoose.disconnect();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
