import bcrypt from "bcrypt";
import { User } from "../models/index.js";
import { issue, requireDatabase, clear } from "../middleware/session.js";
import { field, fail } from "../middleware/errors.js";
function profile(user) {
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}
export function me(req, res) {
  res.json({ user: profile(req.user) });
}
export function logout(req, res) {
  clear(res);
  res.json({ user: null });
}
export function authenticate(register) {
  return async (req, res) => {
    const email = field(req.body.email, 254).toLowerCase();
    const { password } = req.body;
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.trim().length < 8 ||
      Buffer.byteLength(password) > 72
    )
      throw fail(
        400,
        "Enter a valid email and password (8+ characters, max 72 bytes).",
      );
    const name = register ? field(req.body.name, 80) : null;
    requireDatabase();
    let user;
    if (register) {
      user = await User.create({
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
      });
    } else {
      user = await User.findOne({ email }).select("+passwordHash");
      if (!user || !(await bcrypt.compare(password, user.passwordHash)))
        throw fail(401, "Incorrect email or password.");
    }
    issue(res, user.id);
    res.status(register ? 201 : 200).json({ user: profile(user) });
  };
}
