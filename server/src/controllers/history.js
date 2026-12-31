import { read, list, remove, persist } from "../services/history.js";
import { field, fail } from "../middleware/errors.js";
export const index = (saved) => async (req, res) =>
  res.json({ conversations: await list(req, saved) });
export async function show(req, res) {
  res.json({ conversation: await read(req, req.params.id) });
}
export async function update(req, res) {
  const row = await read(req, req.params.id);
  if (req.path.endsWith("/save")) {
    if (typeof req.body.isSaved !== "boolean")
      throw fail(400, "Expected isSaved boolean.");
    row.isSaved = req.body.isSaved;
  } else row.title = field(req.body.title, 120);
  res.json({ conversation: await persist(req, row) });
}
export async function destroy(req, res) {
  await remove(req, req.params.id);
  res.json({ ok: true });
}
