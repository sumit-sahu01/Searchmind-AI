import mongoose from "mongoose";
import { Conversation, Usage } from "../models/index.js";
import { fail } from "../middleware/errors.js";
import { limit } from "../config/env.js";
const guests = new Map();
const counts = new Map();
function purge() {
  for (const [key, row] of guests)
    if (Date.now() - row.updatedAt > 3600000) guests.delete(key);
  for (const [key, row] of counts) if (row.date !== today()) counts.delete(key);
}
setInterval(purge, 60000).unref();
const today = () => new Date().toISOString().slice(0, 10);
export async function charge(req) {
  const date = today();
  const userId = req.user ? req.owner : "guest:" + req.owner;
  const cap = req.user
    ? limit("DAILY_SEARCH_LIMIT", 20)
    : limit("GUEST_DAILY_SEARCH_LIMIT", 5);
  let count;
  if (mongoose.connection.readyState === 1) {
    const row = await Usage.findOneAndUpdate(
      { date, userId },
      { $inc: { requestCount: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    count = row.requestCount;
  } else {
    const row = counts.get(userId);
    count = row?.date === date ? row.count + 1 : 1;
    if (counts.size >= 10000 && !row)
      throw fail(503, "Guest capacity reached.");
    counts.set(userId, { date, count });
  }
  if (count > cap)
    throw fail(429, "Daily search limit reached. Resets at midnight UTC.");
}
function key(req, id) {
  return req.owner + "/" + id;
}
export async function read(req, id) {
  if (!mongoose.isObjectIdOrHexString(id))
    throw fail(400, "Invalid conversation ID.");
  const row = req.user
    ? await Conversation.findOne({ _id: id, userId: req.owner })
    : guests.get(key(req, id));
  if (!row) throw fail(404, "Conversation missing or expired.");
  return row;
}
export async function persist(req, row) {
  if (req.user) return row.save();
  row.updatedAt = new Date();
  row.createdAt ??= row.updatedAt;
  await row.validate();
  const k = key(req, row.id);
  guests.delete(k);
  guests.set(k, row);
  const mine = [...guests.keys()].filter((k) => k.startsWith(req.owner + "/"));
  if (mine.length > 10) guests.delete(mine[0]);
  if (guests.size > 300) guests.delete(guests.keys().next().value);
  return row;
}
export async function list(req, saved) {
  if (req.user)
    return Conversation.find(
      { userId: req.owner, ...(saved ? { isSaved: true } : {}) },
      "title updatedAt isSaved",
    ).sort({ updatedAt: -1 });
  return [...guests.values()]
    .reverse()
    .filter((r) => String(r.userId) === req.owner && (!saved || r.isSaved))
    .map(({ _id, title, updatedAt, isSaved }) => ({
      _id,
      title,
      updatedAt,
      isSaved,
    }));
}
export async function remove(req, id) {
  if (id) await read(req, id);
  if (req.user)
    await Conversation.deleteMany({
      userId: req.owner,
      ...(id ? { _id: id } : {}),
    });
  else
    for (const k of guests.keys())
      if (id ? k === key(req, id) : k.startsWith(req.owner + "/"))
        guests.delete(k);
}
