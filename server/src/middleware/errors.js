export function fail(status, message, code = "REQUEST_FAILED") {
  return Object.assign(new Error(message), {
    status,
    messageSafe: message,
    code,
  });
}
export function errors(err, req, res, next) {
  if (res.writableEnded) return next(err);
  if (err.name === "VersionError")
    err = fail(409, "Conversation changed. Reload and retry.");
  if (err.code === 11000) err = fail(409, "Email already registered.");
  if (err.type === "entity.too.large") err = fail(413, "Request too large.");
  if (err.type === "entity.parse.failed") err = fail(400, "Invalid JSON.");
  if (err.name?.startsWith("Mongo") || err.name === "MongooseError")
    err = fail(503, "Database unavailable. Please retry.");
  const body = {
    error: err.messageSafe || "Unable to complete request.",
    code: err.messageSafe ? err.code : "INTERNAL",
  };
  if (res.headersSent) return res.end(JSON.stringify(body) + "\n");
  res.status(err.messageSafe ? err.status : 500).json(body);
}
export function field(value, max = 500) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw fail(400, "Enter valid text up to " + max + " characters.");
  return value.trim();
}
