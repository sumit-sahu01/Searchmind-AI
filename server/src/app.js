import "./config/env.js";
import { verifyOrigin } from "./middleware/origin.js";
import { routes } from "./routes/api.js";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { origin, production, limit } from "./config/env.js";
import { errors, fail } from "./middleware/errors.js";
import mongoose from "mongoose";
import { throttle } from "./middleware/budget.js";
import { observe } from "./services/metrics.js";
import { redis } from "./services/redis.js";
import { docs } from "./routes/docs.js";
export const app = express();
app.set(
  "trust proxy",
  Number(process.env.TRUST_PROXY_HOPS || (production ? 1 : 0)),
);
app.use(
  observe,
  helmet(),
  verifyOrigin,
  cors({
    origin,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-SearchMind", "Accept"],
    methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"],
  }),
  cookieParser(),
);
app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    database: mongoose.connection.readyState === 1 ? "connected" : "offline",
  }),
);
app.get("/api/ready", (req, res) => {
  const ok =
    mongoose.connection.readyState === 1 &&
    (!redis || redis.status === "ready") &&
    !!process.env.GEMINI_API_KEY &&
    !!process.env.TAVILY_API_KEY;
  res.status(ok ? 200 : 503).json({ ok });
});
app.use(
  throttle(limit("GLOBAL_RPM", 100)),
  express.json({ limit: "12kb" }),
  (req, res, next) => {
    req.body ??= {};
    next();
  },
);
app.use("/api", docs);
app.use("/api", routes(throttle));
app.use((req, res, next) => next(fail(404, "Route not found.")), errors);
