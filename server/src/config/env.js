import "dotenv/config";
import { randomBytes } from "node:crypto";
const env = process.env;
export const production = env.NODE_ENV === "production";
export const origin = env.CLIENT_URL || "http://localhost:5173";
if (
  production &&
  (!origin.startsWith("https://") || !env.JWT_SECRET || !env.MONGODB_URI)
)
  throw Error("Configure HTTPS CLIENT_URL, JWT_SECRET and Atlas");
export const secret = env.JWT_SECRET || randomBytes(64).toString("hex");
if (secret.length < 32) throw Error("Use a longer JWT secret");
export function limit(name, fallback) {
  const n = Number(env[name]);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}
