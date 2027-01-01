import { Router } from "express";
import { authorize } from "../middleware/session.js";
import { validate, parse, jobId } from "../middleware/validation.js";
import { metrics } from "../services/metrics.js";
import { enqueue, status } from "../jobs/queue.js";
import { fail } from "../middleware/errors.js";
export const admin = Router();
admin.use(authorize("admin"));
admin.get("/metrics", (req, res) =>
  res.json({ metrics, uptime: process.uptime() }),
);
admin.post("/jobs", validate("/admin/jobs"), async (req, res) => {
  const { date } = req.body;
  if (date > new Date().toISOString().slice(0, 10))
    throw fail(400, "Choose a date through today.");
  res.status(202).json(await enqueue(date));
});
admin.get("/jobs/:id", async (req, res) =>
  res.json(await status(parse(jobId, req.params.id))),
);
