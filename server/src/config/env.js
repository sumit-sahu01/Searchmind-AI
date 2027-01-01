import dotenv from "dotenv";
if (process.env.NODE_ENV !== "test") dotenv.config({ quiet: true });
import { randomBytes } from "node:crypto";
import { z } from "zod";
const env = process.env;
export const production = env.NODE_ENV === "production";
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  CLIENT_URL: z.url().default("http://localhost:5173"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  JWT_SECRET: z.string().min(32).optional(),
  MONGODB_URI: z.string().startsWith("mongodb+srv://").optional(),
  REDIS_URL: z
    .url()
    .regex(/^rediss?:\/\//)
    .optional(),
  GEMINI_MODEL: z
    .string()
    .regex(/^[\w.-]+$/)
    .optional(),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  TAVILY_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_FALLBACK_MODEL: z
    .string()
    .regex(/^[\w.-]+$/)
    .optional(),
  ENABLE_JOBS: z.enum(["true", "false"]).optional(),
  BIND_HOST: z.enum(["0.0.0.0", "127.0.0.1"]).optional(),
  TRUST_PROXY_HOPS: z.enum(["0", "1"]).optional(),
});
const checked = schema.safeParse(
  Object.fromEntries(Object.entries(env).filter(([, v]) => v !== "")),
);
if (!checked.success)
  throw Error(
    "Invalid environment settings: " +
      checked.error.issues.map((e) => e.path.join(".")).join(","),
  );
const url = new URL(checked.data.CLIENT_URL);
if (
  !["http:", "https:"].includes(url.protocol) ||
  url.pathname !== "/" ||
  url.username ||
  url.password ||
  url.search ||
  url.hash
)
  throw Error("CLIENT_URL must be an origin");
export const origin = url.origin;
if (
  production &&
  (url.protocol !== "https:" ||
    !env.JWT_SECRET ||
    !env.MONGODB_URI ||
    env.REDIS_URL?.startsWith("redis:"))
)
  throw Error(
    "Configure HTTPS CLIENT_URL, JWT_SECRET, Atlas and TLS for cloud Redis",
  );
if (env.ENABLE_JOBS === "true" && !env.REDIS_URL)
  throw Error("Jobs require REDIS_URL");
export const secret = env.JWT_SECRET || randomBytes(64).toString("hex");
export function limit(name, fallback) {
  if (!env[name]) return fallback;
  const n = z.coerce
    .number()
    .int()
    .positive()
    .max(100000000)
    .safeParse(env[name]);
  if (!n.success) throw Error("Invalid " + name);
  return n.data;
}
for (const name of [
  "MAX_INPUT_TOKENS",
  "MAX_OUTPUT_TOKENS",
  "DAILY_SEARCH_LIMIT",
  "GUEST_DAILY_SEARCH_LIMIT",
  "GUEST_TTL",
  "CACHE_TTL",
  "JOB_TTL",
  "PROVIDER_RPM",
  "USER_RPM",
  "SEARCH_RPM",
  "SESSION_TTL",
  "GLOBAL_RPM",
  "MAX_CONCURRENT",
])
  limit(name, 1);
