import Redis from "ioredis";
import { randomUUID, createHash } from "node:crypto";
import { limit } from "../config/env.js";
import { event, metrics } from "./metrics.js";
import { fail } from "../middleware/errors.js";
export const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      commandTimeout: 2500,
      connectTimeout: 3000,
      enableOfflineQueue: false,
    })
  : null;
redis?.on("error", () => event({ category: "redis_error" }));
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export async function required(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e.messageSafe) throw e;
    throw fail(503, "Temporary storage unavailable.", "REDIS");
  }
}
export async function optional(fn) {
  if (!redis) return;
  try {
    return await fn(redis);
  } catch {
    event({ category: "cache_unavailable" });
  }
}
export const unlock = `if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end return 0`;
const pending = new Map();
export const normalizeKey = (q) => q.trim().toLowerCase().replace(/\s+/g, " ");
export async function publicResults(query, load, client = redis) {
  const normalized = normalizeKey(query);
  const allowed = (process.env.PUBLIC_CACHE_QUERIES || "")
    .split("|")
    .map(normalizeKey);
  if (!client || !allowed.includes(normalized)) return load();
  const key =
    "sm:public:" + hash((process.env.CACHE_VERSION || "1") + ":" + normalized);
  if (pending.has(key)) return pending.get(key);
  async function resolve() {
    let cached;
    try {
      cached = await client.get(key);
    } catch {
      event({ cache: "offline" });
    }
    if (cached) {
      metrics.cacheHits++;
      event({ cache: "hit" });
      try {
        return JSON.parse(cached);
      } catch {
        /* replace malformed entry */
      }
    }
    metrics.cacheMisses++;
    event({ cache: "miss" });
    const token = randomUUID();
    let acquired = false;
    try {
      acquired = await client.set(key + ":lock", token, "EX", 12, "NX");
      if (!acquired) {
        for (let i = 0; i < 5; i++) {
          await new Promise((r) => setTimeout(r, 200));
          const v = await client.get(key);
          if (v) return JSON.parse(v);
        }
      }
    } catch {
      event({ cache: "lock_unavailable" });
    }
    try {
      const data = await load();
      try {
        await client.set(
          key,
          JSON.stringify(data),
          "EX",
          limit("CACHE_TTL", 300),
        );
      } catch {
        event({ cache: "write_failed" });
      }
      return data;
    } finally {
      if (acquired)
        await client.eval(unlock, 1, key + ":lock", token).catch(() => {});
    }
  }
  const job = resolve().finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}
