import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { randomBytes, randomUUID } from "node:crypto";
import { User, Session } from "../models/index.js";
import { secret, production, limit } from "../config/env.js";
import { fail } from "./errors.js";
import { hash, optional } from "../services/redis.js";
const options = {
  httpOnly: true,
  secure: production,
  sameSite: "lax",
  path: "/",
};
const refreshOptions = { ...options, path: "/api" };
const verify = (raw, kind) =>
  jwt.verify(raw, secret, {
    algorithms: ["HS256"],
    issuer: "searchmind",
    audience: kind,
  });
const sign = (payload, kind, ttl) =>
  jwt.sign(payload, secret, {
    algorithm: "HS256",
    issuer: "searchmind",
    audience: kind,
    jwtid: randomUUID(),
    expiresIn: ttl,
  });
function access(res, id, sid) {
  const seconds = sid ? 900 : 86400;
  res.cookie(
    "session",
    sign({ sub: String(id), sid, guest: !sid }, "access", seconds),
    { ...options, maxAge: seconds * 1000 },
  );
}
export function clear(res) {
  res.clearCookie("session", options);
  res.clearCookie("refresh", refreshOptions);
}
export function requireDatabase() {
  if (mongoose.connection.readyState !== 1)
    throw fail(503, "Account storage unavailable. Please retry.");
}
function pair(res, userId, sid, raw, seconds) {
  access(res, userId, sid);
  res.cookie("refresh", raw, { ...refreshOptions, maxAge: seconds * 1000 });
}
export async function issue(res, id) {
  const sid = new mongoose.Types.ObjectId().toString(),
    seconds = limit("SESSION_TTL", 604800);
  const raw = sign({ sub: String(id), sid }, "refresh", seconds);
  await Session.create({
    _id: sid,
    userId: id,
    tokenHash: hash(raw),
    expiresAt: new Date(Date.now() + seconds * 1000),
  });
  pair(res, id, sid, raw, seconds);
}
async function revoke(sid) {
  requireDatabase();
  await Session.updateOne({ _id: sid }, { $set: { revokedAt: new Date() } });
  await optional((c) => c.del("sm:session:" + sid));
}
export async function refresh(req, res) {
  const raw = req.cookies.refresh;
  let claims;
  try {
    claims = verify(raw, "refresh");
  } catch {
    clear(res);
    throw fail(401, "Sign in again.", "EXPIRED");
  }
  requireDatabase();
  const { sub, sid, exp } = claims,
    seconds = exp - Math.floor(Date.now() / 1000);
  if (seconds < 1) {
    clear(res);
    throw fail(401, "Sign in again.");
  }
  const rotated = sign({ sub, sid }, "refresh", seconds);
  const row = await Session.findOneAndUpdate(
    {
      _id: sid,
      userId: sub,
      tokenHash: hash(raw),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { tokenHash: hash(rotated), rotatedAt: new Date() } },
  );
  if (!row) {
    await revoke(sid);
    clear(res);
    throw fail(401, "Session revoked. Sign in again.", "REFRESH_REUSED");
  }
  pair(res, sub, sid, rotated, seconds);
  res.json({ ok: true });
}
export async function logout(req, res) {
  let sid;
  for (const [name, type] of [
    ["refresh", "refresh"],
    ["session", "access"],
  ]) {
    try {
      sid = verify(req.cookies[name], type).sid;
      if (sid) break;
    } catch {
      /* expired cookie */
    }
  }
  if (sid) await revoke(sid);
  clear(res);
  res.json({ user: null });
}
export async function logoutAll(req, res) {
  await Session.updateMany(
    { userId: req.owner, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  clear(res);
  res.json({ user: null });
}
export async function session(req, res, next) {
  const raw = req.cookies.session;
  if (!raw) {
    // An expired account access cookie must never silently become a guest.
    if (req.cookies.refresh)
      throw fail(401, "Please refresh your session.", "ACCESS_EXPIRED");
    req.owner = randomBytes(12).toString("hex");
    access(res, req.owner);
    return next();
  }
  let claims;
  try {
    claims = verify(raw, "access");
  } catch {
    throw fail(401, "Session expired. Please sign in again.", "ACCESS_EXPIRED");
  }
  req.owner = claims.sub;
  if (!claims.guest) {
    requireDatabase();
    const active = await Session.exists({
      _id: claims.sid,
      userId: req.owner,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!active) {
      clear(res);
      throw fail(401, "Session revoked.");
    }
    req.user = await User.findById(req.owner);
    if (!req.user) {
      clear(res);
      throw fail(401, "Account unavailable.");
    }
    await optional((c) =>
      c.set("sm:session:" + claims.sid, String(Date.now()), "EX", 900),
    );
  }
  next();
}
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) throw fail(401, "Sign in required.");
    if (!roles.includes(req.user.role))
      throw fail(403, "Insufficient permissions.");
    next();
  };
