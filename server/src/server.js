import { event } from "./services/metrics.js";
import { redis } from "./services/redis.js";
import { closeQueue } from "./jobs/queue.js";
import { app } from "./app.js";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI;
async function connect() {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 12000,
    });
    event({ database: "connected" });
  } catch {
    event({ database: "unavailable" });
    setTimeout(connect, 30000);
  }
}
if (uri) connect();
const server = app.listen(
  process.env.PORT || 5000,
  process.env.BIND_HOST ||
    (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
  (err) => {
    if (err) throw err;
    event({ port: server.address().port });
  },
);
server.requestTimeout = 15000;
server.setTimeout(95000);
function shutdown() {
  server.close(async () => {
    await closeQueue();
    redis?.disconnect();
    await mongoose.disconnect();
    process.exit(0);
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
