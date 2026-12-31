import { Router } from "express";
import * as auth from "../controllers/auth.js";
import * as history from "../controllers/history.js";
import { session } from "../middleware/session.js";
import { search } from "../controllers/search.js";
export function routes(throttle) {
  const api = Router();
  const loginLimit = throttle(12, 900000);
  api.post("/auth/login", loginLimit, auth.authenticate(false));
  api.post("/auth/register", loginLimit, auth.authenticate(true));
  api.post("/auth/logout", auth.logout);
  api.use(session);
  api.get("/auth/me", auth.me);
  api.use("/search", throttle(15));
  api.post("/search", search("new"));
  api.post("/search/follow-up", search("follow"));
  api.post("/search/regenerate", search("redo"));
  api.get("/conversations", history.index(false));
  api.get("/conversations/saved", history.index(true));
  api.get("/conversations/:id", history.show);
  api.patch("/conversations/:id", history.update);
  api.patch("/conversations/:id/save", history.update);
  api.delete("/conversations/:id", history.destroy);
  api.delete("/conversations", history.destroy);
  return api;
}
