import { routes } from "./routes/api.js";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { origin, production } from "./config/env.js";
import { errors, fail } from "./middleware/errors.js";
import mongoose from "mongoose";
export const app = express();
if (production) app.set("trust proxy", 1);
app.use(helmet(), cors({ origin, credentials: true }), cookieParser());
app.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (
    req.method !== "GET" &&
    (req.get("Origin") !== origin || req.get("X-SearchMind") !== "1")
  )
    throw fail(403, "Request origin or header rejected.");
  next();
});
app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    database: mongoose.connection.readyState === 1 ? "connected" : "offline",
  }),
);
export const throttle = (limit, windowMs = 60000) =>
  rateLimit({
    limit,
    windowMs,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      error: "Too many requests. Try again later.",
      code: "RATE_LIMIT",
    },
  });
app.use(throttle(100), express.json({ limit: "12kb" }), (req, res, next) => {
  req.body ??= {};
  next();
});
app.use("/api", routes(throttle));
app.use((req, res, next) => next(fail(404, "Route not found.")), errors);
