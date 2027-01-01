import pino from "pino";
import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
const traces = new AsyncLocalStorage();
export const log = pino({
  level: process.env.NODE_ENV === "test" ? "silent" : "info",
  base: null,
  redact: [
    "password",
    "authorization",
    "cookie",
    "token",
    "body",
    "headers",
    "url",
    "*.password",
    "*.token",
  ],
});
export const metrics = {
  requests: 0,
  errors: 0,
  searches: 0,
  cacheHits: 0,
  cacheMisses: 0,
  providerFailures: 0,
  inputTokens: 0,
  outputTokens: 0,
  jobFailures: 0,
};
export function event(data) {
  log.info({ requestId: traces.getStore(), ...data });
}
export function observe(req, res, next) {
  const requestId = randomUUID(),
    start = performance.now();
  req.id = requestId;
  res.set("X-Request-ID", requestId);
  metrics.requests++;
  res.once("finish", () => {
    if (res.statusCode >= 400 || res.locals.error) metrics.errors++;
    log.info({
      requestId,
      method: req.method,
      route: req.route?.path || "unmatched",
      status: res.statusCode,
      durationMs: Math.round(performance.now() - start),
      category: res.locals.error,
    });
  });
  traces.run(requestId, next);
}
export async function timed(provider, fn) {
  const start = performance.now();
  let failed = false;
  try {
    return await fn();
  } catch (err) {
    failed = true;
    metrics.providerFailures++;
    throw err;
  } finally {
    event({
      provider,
      failed,
      durationMs: Math.round(performance.now() - start),
    });
  }
}
