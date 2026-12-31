import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { User } from "../models/index.js";
import { secret, production } from "../config/env.js";
import { fail } from "./errors.js";
const options = {
  httpOnly: true,
  secure: production,
  sameSite: "lax",
  path: "/",
};
export function issue(res, id, guest = false) {
  const seconds = guest ? 86400 : 604800;
  res.cookie(
    "session",
    jwt.sign({ sub: String(id), guest }, secret, { expiresIn: seconds }),
    { ...options, maxAge: 1000 * seconds },
  );
}
export function clear(res) {
  res.clearCookie("session", options);
}
export function requireDatabase() {
  if (mongoose.connection.readyState !== 1)
    throw fail(
      503,
      "Accounts require MongoDB Atlas. Check MONGODB_URI and network access.",
    );
}
export async function session(req, res, next) {
  if (!req.cookies.session) {
    req.owner = randomBytes(12).toString("hex");
    issue(res, req.owner, true);
  } else {
    let claims;
    try {
      claims = jwt.verify(req.cookies.session, secret, {
        algorithms: ["HS256"],
      });
    } catch {
      clear(res);
      throw fail(401, "Session expired. Please sign in again.");
    }
    req.owner = claims.sub;
    if (!claims.guest) {
      requireDatabase();
      req.user = await User.findById(req.owner);
      if (!req.user) {
        clear(res);
        throw fail(401, "Account unavailable.");
      }
    }
  }
  next();
}
