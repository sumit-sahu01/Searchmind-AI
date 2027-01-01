import { z } from "zod";
import { fail } from "./errors.js";
export const id = z.string().regex(/^[a-f\d]{24}$/i);
export const question = z.string().trim().min(1).max(500);
const credentials = {
  email: z.string().trim().toLowerCase().email().max(254),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((v) => v.trim().length >= 8 && Buffer.byteLength(v) <= 72),
};
const base = { searchMode: z.enum(["ai", "web"]).optional(), question };
export const bodies = {
  "/auth/register": z.strictObject({
    ...credentials,
    name: z.string().trim().min(1).max(80),
  }),
  "/auth/login": z.strictObject({
    ...credentials,
    name: z.string().max(80).optional(),
  }),
  "/search": z.strictObject({ ...base, conversationId: id.optional() }),
  "/search/follow-up": z.strictObject({ ...base, conversationId: id }),
  "/search/regenerate": z.strictObject({
    ...base,
    question: question.optional(),
    conversationId: id,
  }),
  "/conversations/:id": z.strictObject({
    title: z.string().trim().min(1).max(120),
  }),
  "/conversations/:id/save": z.strictObject({ isSaved: z.boolean() }),
  "/admin/jobs": z.strictObject({ date: z.iso.date() }),
};
export const pagination = z.strictObject({
  limit: z.coerce.number().int().min(1).max(50).default(25),
  cursor: z.string().max(120).optional(),
});
export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw fail(400, "Check request fields and try again.", "VALIDATION");
  return result.data;
}
export const validate = (path) => (req, res, next) => {
  req.body = parse(bodies[path], req.body);
  next();
};
export const jobId = z.string().regex(/^usage-\d{4}-\d{2}-\d{2}$/);
