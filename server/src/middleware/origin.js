import { origin } from "../config/env.js";
import { fail } from "./errors.js";

export function verifyOrigin(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  let source = req.get("Origin");
  if (source === undefined && req.get("Referer")) {
    try {
      source = new URL(req.get("Referer")).origin;
    } catch {
      source = null;
    }
  }
  if (source !== origin || req.get("X-SearchMind") !== "1")
    throw fail(
      403,
      "Open SearchMind on its configured website and retry.",
      "ORIGIN_REJECTED",
    );
  next();
}
