import mongoose from "mongoose";
import { Conversation, Usage } from "../models/index.js";
import { fail } from "../middleware/errors.js";
import { limit, production } from "../config/env.js";
import { redis, required } from "./redis.js";
import { increment } from "../middleware/budget.js";
import { parse, pagination, id } from "../middleware/validation.js";
const guests = new Map(),
  counts = new Map();
const ttl = limit("GUEST_TTL", 3600);
const today = () => new Date().toISOString().slice(0, 10);
setInterval(() => {
  for (const [k, row] of guests)
    if (Date.now() - row.updatedAt > ttl * 1000) guests.delete(k);
  for (const [k, row] of counts) if (row.date !== today()) counts.delete(k);
}, 60000).unref();
export async function charge(req) {
  const date = today(),
    userId = req.user ? req.owner : "guest:" + req.owner;
  const cap = req.user
    ? limit("DAILY_SEARCH_LIMIT", 20)
    : limit("GUEST_DAILY_SEARCH_LIMIT", 5);
  const seconds = 86400 - (Math.floor(Date.now() / 1000) % 86400);
  const check = (count) => {
    if (count > cap)
      throw Object.assign(
        fail(
          429,
          "Daily search limit reached. Resets at midnight UTC.",
          "DAILY_LIMIT",
        ),
        { retryAfter: seconds },
      );
  };
  if (redis)
    check(await increment("sm:usage:" + date + ":" + userId, seconds + 60));
  if (mongoose.connection.readyState === 1) {
    const row = await Usage.findOneAndUpdate(
      { date, userId },
      { $inc: { requestCount: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    check(row.requestCount);
  } else if (production || req.user)
    throw fail(503, "Usage accounting unavailable.");
  else {
    const row = counts.get(userId);
    if (!row && counts.size >= 10000)
      throw fail(503, "Guest capacity reached.");
    const count = row?.date === date ? row.count + 1 : 1;
    counts.set(userId, { date, count });
    check(count);
  }
}
const prefix = (req) => "sm:guest:{" + req.owner + "}:";
const key = (req, id) => prefix(req) + id;
export async function read(req, value, lean = false) {
  const objectId = parse(id, value);
  let row;
  if (req.user) {
    const query = Conversation.findOne({ _id: objectId, userId: req.owner });
    row = await (lean ? query.lean() : query);
  } else if (redis) {
    const raw = await required(() => redis.get(key(req, value)));
    if (raw) row = Conversation.hydrate(JSON.parse(raw));
  } else row = guests.get(key(req, value));
  if (!row || String(row.userId) !== req.owner)
    throw fail(404, "Conversation missing or expired.");
  return row;
}
const saveGuest = `
local index=KEYS[1]
redis.call('set',KEYS[2],ARGV[1],'EX',ARGV[2])
redis.call('zadd',index,ARGV[3],KEYS[2])
redis.call('expire',index,ARGV[2])
for _,key in ipairs(redis.call('zrange',index,0,-11)) do redis.call('del',key);redis.call('zrem',index,key) end
return 1`;
export async function persist(req, row) {
  if (req.user) return row.save();
  row.updatedAt = new Date();
  row.createdAt ??= row.updatedAt;
  await row.validate();
  const k = key(req, row.id);
  if (redis) {
    await required(() =>
      redis.eval(
        saveGuest,
        2,
        key(req, "index"),
        k,
        JSON.stringify(row),
        ttl,
        Date.now(),
      ),
    );
  } else {
    guests.delete(k);
    guests.set(k, row);
    const mine = [...guests.keys()].filter((k) => k.startsWith(prefix(req)));
    if (mine.length > 10) guests.delete(mine[0]);
    if (guests.size > 300) guests.delete(guests.keys().next().value);
  }
  return row;
}
export function cursorFilter(cursor) {
  if (!cursor) return {};
  const [iso, value, ...extra] = Buffer.from(cursor, "base64url")
    .toString()
    .split("|");
  const updatedAt = new Date(iso);
  if (
    extra.length ||
    !Number.isFinite(+updatedAt) ||
    updatedAt.toISOString() !== iso ||
    !id.safeParse(value).success
  )
    throw fail(400, "Invalid cursor.");
  return {
    $or: [
      { updatedAt: { $lt: updatedAt } },
      { updatedAt, _id: { $lt: value } },
    ],
  };
}
export async function list(req, saved) {
  const { limit: size, cursor } = parse(pagination, req.query);
  const filter = cursorFilter(cursor);
  let rows;
  if (req.user) {
    rows = await Conversation.find(
      { userId: req.owner, ...(saved ? { isSaved: true } : {}), ...filter },
      "title updatedAt isSaved",
    )
      .sort({ updatedAt: -1, _id: -1 })
      .limit(size + 1)
      .lean();
  } else {
    if (redis) {
      const keys = await required(() =>
        redis.zrevrange(key(req, "index"), 0, 9),
      );
      rows = keys.length
        ? (await required(() => redis.mget(...keys)))
            .filter(Boolean)
            .map((v) => JSON.parse(v))
        : [];
    } else rows = [...guests.values()];
    const bound = filter.$or?.[1];
    rows = rows
      .filter((r) => String(r.userId) === req.owner && (!saved || r.isSaved))
      .map(({ _id, title, updatedAt, isSaved }) => ({
        _id: String(_id),
        title,
        updatedAt: new Date(updatedAt),
        isSaved,
      }))
      .filter(
        (r) =>
          !bound ||
          r.updatedAt < bound.updatedAt ||
          (+r.updatedAt === +bound.updatedAt && r._id < bound._id.$lt),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt || b._id.localeCompare(a._id));
  }
  const conversations = rows.slice(0, size),
    last = conversations.at(-1);
  return {
    conversations,
    nextCursor:
      rows.length > size
        ? Buffer.from(last.updatedAt.toISOString() + "|" + last._id).toString(
            "base64url",
          )
        : null,
  };
}
export async function remove(req, value) {
  if (value) await read(req, value);
  if (req.user)
    return Conversation.deleteMany({
      userId: req.owner,
      ...(value ? { _id: value } : {}),
    });
  if (redis) {
    const index = key(req, "index");
    if (value)
      return required(() =>
        redis.eval(
          "redis.call('zrem',KEYS[1],KEYS[2]);return redis.call('del',KEYS[2])",
          2,
          index,
          key(req, value),
        ),
      );
    return required(() =>
      redis.eval(
        "for _,k in ipairs(redis.call('zrange',KEYS[1],0,-1)) do redis.call('del',k) end return redis.call('del',KEYS[1])",
        1,
        index,
      ),
    );
  }
  for (const k of guests.keys())
    if (value ? k === key(req, value) : k.startsWith(prefix(req)))
      guests.delete(k);
}
