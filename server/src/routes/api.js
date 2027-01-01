import { admin } from "./admin.js";
import { limit } from "../config/env.js";
import { validate } from "../middleware/validation.js";
import { Router } from "express";
import * as auth from "../controllers/auth.js";
import * as history from "../controllers/history.js";
import {
  session,
  refresh,
  logout,
  logoutAll,
  authorize,
} from "../middleware/session.js";
import { search } from "../controllers/search.js";
export function routes(throttle) {
  const api = Router();
  const loginLimit = throttle(12, 900000, "login");
  api.post(
    "/auth/login",
    loginLimit,
    validate("/auth/login"),
    auth.authenticate(false),
  );
  api.post(
    "/auth/register",
    loginLimit,
    validate("/auth/register"),
    auth.authenticate(true),
  );
  api.post("/auth/logout", logout);
  api.post("/auth/refresh", refresh);
  api.use(session);
  api.post("/auth/logout-all", authorize("user", "admin"), logoutAll);
  api.use("/admin", admin);
  api.get("/auth/me", auth.me);
  api.use(
    "/search",
    throttle(limit("SEARCH_RPM", 15), 60000, "ip-search"),
    throttle(limit("USER_RPM", 12), 60000, "identity", true),
  );
  api.post("/search", validate("/search"), search("new"));
  api.post(
    "/search/follow-up",
    validate("/search/follow-up"),
    search("follow"),
  );
  api.post(
    "/search/regenerate",
    validate("/search/regenerate"),
    search("redo"),
  );
  api.get("/conversations", history.index(false));
  api.get("/conversations/saved", history.index(true));
  api.get("/conversations/:id", history.show);
  api.patch(
    "/conversations/:id",
    validate("/conversations/:id"),
    history.update,
  );
  api.patch(
    "/conversations/:id/save",
    validate("/conversations/:id/save"),
    history.update,
  );
  api.delete("/conversations/:id", history.destroy);
  api.delete("/conversations", history.destroy);
  return api;
}
