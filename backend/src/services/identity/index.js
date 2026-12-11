import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import {
  createAdminToken,
  createMemberToken,
  validateJwtEnvironment,
} from "../../shared/auth.js";
import { requireActiveStaff } from "../../shared/active-auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, notFoundHandler } from "../../shared/http.js";

validateJwtEnvironment();

const app = express();
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "16kb" }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get("/health", (req, res) => res.json({ status: "ok", service: "identity" }));

app.post("/auth/login", loginLimiter, asyncRoute(async (req, res) => {
  const credentials = loginSchema.parse(req.body);
  const email = credentials.email.toLowerCase();
  const { rows } = await pool.query(
    "SELECT id, email, password_hash, role FROM identity.admin_users WHERE email = $1",
    [email],
  );
  const user = rows[0];
  if (user) {
    if (!(await bcrypt.compare(credentials.password, user.password_hash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    const token = user.role === "member" ? createMemberToken(user) : createAdminToken(user);
    return res.json({
      token,
      user: {
        id: user.id,
        memberId: user.role === "member" ? user.id : undefined,
        email: user.email,
        role: user.role,
      },
    });
  }

  const memberResult = await pool.query(
    `SELECT id, email, password_hash, account_role
     FROM members.members
     WHERE email = $1 AND password_hash IS NOT NULL AND archived_at IS NULL`,
    [email],
  );
  const member = memberResult.rows[0];
  if (!member || !(await bcrypt.compare(credentials.password, member.password_hash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  if (member.account_role !== "member") {
    throw new Error("Member role is missing its identity account.");
  }
  const token = createMemberToken(member);
  return res.json({
    token,
    user: { id: member.id, memberId: member.id, email: member.email, role: "member" },
  });
}));

app.get("/auth/me", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id, email, role FROM identity.admin_users WHERE id = $1",
    [req.admin.id],
  );
  if (!rows[0]) return res.status(401).json({ error: "Administrator account no longer exists." });
  return res.json({ user: rows[0] });
}));

app.use(notFoundHandler);
app.use(errorHandler);

async function ensureBootstrapAdmin() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error("Set BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters.");
  }
  z.string().email().parse(email);
  const existing = await pool.query("SELECT id FROM identity.admin_users WHERE email = $1", [email]);
  if (existing.rowCount) return;
  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO identity.admin_users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING",
    [email, passwordHash],
  );
}

await ensureBootstrapAdmin();
const port = Number(process.env.PORT || 4101);
app.listen(port, "0.0.0.0", () => console.log(`Identity service listening on ${port}`));
