import { Queue } from "bullmq";
import { redis, optional, required } from "../services/redis.js";
import { limit } from "../config/env.js";
import { fail } from "../middleware/errors.js";
import { event } from "../services/metrics.js";
export const queueName = "searchmind-analytics";
export const enabled = Boolean(redis && process.env.ENABLE_JOBS === "true");
let queue;
function getQueue() {
  if (!enabled) throw fail(503, "Background worker disabled.", "JOBS_DISABLED");
  if (!queue) {
    queue = new Queue(queueName, {
      connection: redis,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: { age: 86400, count: 500 },
        removeOnFail: { age: 604800, count: 500 },
      },
    });
    queue.on("error", () => event({ category: "queue_error" }));
  }
  return queue;
}
export async function enqueue(date) {
  const q = getQueue();
  const id = "usage-" + date;
  const job = await required(() =>
    q.add("daily-usage", { date }, { jobId: id }),
  );
  event({ job: id, status: "submitted" });
  return { id: job.id, status: await required(() => job.getState()) };
}
export async function status(id) {
  const q = getQueue();
  const key = "sm:job:" + id;
  const value = await optional((c) => c.get(key));
  if (value) return JSON.parse(value);
  const job = await required(() => q.getJob(id));
  if (!job) throw fail(404, "Job not found.");
  const state = await required(() => job.getState());
  const result = {
    id,
    status: state,
    attempts: job.attemptsMade,
    ...(state === "completed" ? { result: job.returnvalue } : {}),
  };
  await optional((c) =>
    c.set(
      key,
      JSON.stringify(result),
      "EX",
      ["completed", "failed"].includes(state) ? limit("JOB_TTL", 60) : 2,
    ),
  );
  return result;
}
export async function closeQueue() {
  await queue?.close();
}
