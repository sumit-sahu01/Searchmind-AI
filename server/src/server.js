import { app } from "./app.js";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI;
async function connect() {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 12000,
    });
    console.log("Atlas connected");
  } catch {
    console.warn("Atlas unavailable. Check credentials and IP access.");
    setTimeout(connect, 30000);
  }
}
if (uri) connect();
const server = app.listen(
  process.env.PORT || 5000,
  process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  (err) => {
    if (err) throw err;
    console.log("SearchMind listening on", server.address().port);
  },
);
server.requestTimeout = 15000;
server.setTimeout(95000);
