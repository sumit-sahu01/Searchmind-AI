import { rateLimit } from "express-rate-limit";

import { randomUUID } from "node:crypto";
import { redis, required } from "../services/redis.js";
import { limit } from "../config/env.js";
import { fail } from "./errors.js";
export function throttle(
  max,
  windowMs = 60000,
  name = "global",
  byOwner = false,
) {
  const prefix = "sm:rate:" + name + ":";
  const store = redis
    ? {
        prefix,
        async increment(id) {
          const [totalHits, remaining] = await required(() =>
            redis.eval(
              "local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('pexpire',KEYS[1],ARGV[1]) end; return {n,redis.call('pttl',KEYS[1])}",
              1,
              prefix + id,
              windowMs,
            ),
          );
          return { totalHits, resetTime: new Date(Date.now() + remaining) };
        },
        decrement: (id) => required(() => redis.decr(prefix + id)),
        resetKey: (id) => required(() => redis.del(prefix + id)),
      }
    : undefined;
  return rateLimit({
    limit: max,
    windowMs,
    store,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...(byOwner ? { keyGenerator: (req) => req.owner } : {}),
    handler(req, res, next) {
      next(fail(429, "Too many requests. Try again later.", "RATE_LIMIT"));
    },
  });
}
export const counterScript =
  "local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('expire',KEYS[1],ARGV[1]) end; return n";
export const increment = (key, ttl) =>
  required(() => redis.eval(counterScript, 1, key, ttl));
const pending = new Set();
let minute = 0,
  calls = 0;
export async function providerPermit() {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    calls = 0;
  }
  const count = redis ? await increment("sm:provider:" + now, 65) : ++calls;
  if (count > limit("PROVIDER_RPM", 60))
    throw fail(429, "Provider capacity reached.", "QUOTA");
}
// The sorted set holds expiring leases, including a recovery window for crashed processes.
const acquireScript = `
redis.call('zremrangebyscore',KEYS[2],'-inf',ARGV[1])
if redis.call('zcard',KEYS[2]) >= tonumber(ARGV[2]) then return 0 end
if not redis.call('set',KEYS[1],ARGV[3],'EX',100,'NX') then return 0 end
redis.call('zadd',KEYS[2],tonumber(ARGV[1])+100000,ARGV[3])
redis.call('expire',KEYS[2],110)
return 1`;
const releaseScript = `
if redis.call('get',KEYS[1])==ARGV[1] then redis.call('del',KEYS[1]) end
return redis.call('zrem',KEYS[2],ARGV[1])`;
export async function reserve(owner) {
  const key = "sm:{slots}:lock:" + owner,
    slots = "sm:{slots}:active",
    token = randomUUID();
  const cap = limit("MAX_CONCURRENT", 12);
  if (pending.has(owner) || pending.size >= cap)
    throw fail(429, "Search already running or service busy.", "BUSY");
  pending.add(owner);
  try {
    if (
      redis &&
      !(await required(() =>
        redis.eval(acquireScript, 2, key, slots, Date.now(), cap, token),
      ))
    )
      throw fail(429, "Search already running or service busy.", "BUSY");
  } catch (e) {
    pending.delete(owner);
    throw e;
  }
  return () => {
    pending.delete(owner);
    if (redis) redis.eval(releaseScript, 2, key, slots, token).catch(() => {});
  };
}
