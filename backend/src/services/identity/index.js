import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import {
  createAdminToken,
  createMemberToken,
  validateJwtEnvironment,
} from "../../shared/auth.js";
import { requireActiveStaff } from "../../shared/active-auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, HttpError, notFoundHandler } from "../../shared/http.js";
import { isEmailConfigured, sendEmail } from "../../shared/email.js";

validateJwtEnvironment();

const app = express();
const passwordResetMigration = new URL("../../../db/migrations/003-password-reset-otp.sql", import.meta.url);
await pool.query(await readFile(passwordResetMigration, "utf8"));
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});
const resetRequestSchema = z.object({ email: z.string().trim().email().max(254) });
const resetCompleteSchema = z.object({
  email: z.string().trim().email().max(254),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(12).max(200),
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
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});
const passwordResetCompleteLimiter = rateLimit({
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

app.post("/auth/password-reset/request", passwordResetLimiter, asyncRoute(async (req, res) => {
  const { email: rawEmail } = resetRequestSchema.parse(req.body);
  if (!isEmailConfigured()) {
    throw new HttpError(503, "Email delivery is not configured. Contact the gym administrator.");
  }
  const email = rawEmail.toLowerCase();
  const code = String(randomInt(100000, 1000000));
  const otpHash = hashResetCode(email, code);
  const result = await pool.query(
    `INSERT INTO identity.password_reset_otps (email, otp_hash, expires_at)
     SELECT $1, $2, NOW() + INTERVAL '10 minutes'
     WHERE EXISTS (
          SELECT 1 FROM identity.admin_users staff
          WHERE staff.email = $1
            AND (staff.role <> 'member' OR EXISTS (
              SELECT 1 FROM members.members active_member
              WHERE active_member.id = staff.id AND active_member.archived_at IS NULL
            ))
        )
        OR EXISTS (
          SELECT 1 FROM members.members
          WHERE email = $1 AND archived_at IS NULL AND password_hash IS NOT NULL
        )
     ON CONFLICT (email) DO UPDATE
       SET otp_hash = EXCLUDED.otp_hash,
           expires_at = EXCLUDED.expires_at,
           requested_at = NOW(),
           attempts = 0,
           consumed_at = NULL
       WHERE identity.password_reset_otps.requested_at <= NOW() - INTERVAL '1 minute'
     RETURNING email`,
    [email, otpHash],
  );
  if (result.rowCount) {
    void deliverPasswordResetCode(email, code, otpHash);
  }
  return res.status(202).json({
    message: "If an account exists for that email, a reset code will be sent.",
  });
}));

app.post("/auth/password-reset/complete", passwordResetCompleteLimiter, asyncRoute(async (req, res) => {
  const payload = resetCompleteSchema.parse(req.body);
  const email = payload.email.toLowerCase();
  const otpHash = hashResetCode(email, payload.code);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const challenge = await client.query(
      `SELECT otp_hash, expires_at, attempts, consumed_at
       FROM identity.password_reset_otps WHERE email = $1 FOR UPDATE`,
      [email],
    );
    const current = challenge.rows[0];
    if (!current || current.consumed_at || current.expires_at <= new Date() || current.attempts >= 5) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "The reset code is invalid or expired. Request a new code." });
    }
    if (!safeHashMatch(current.otp_hash, otpHash)) {
      await client.query(
        `UPDATE identity.password_reset_otps
         SET attempts = attempts + 1,
             consumed_at = CASE WHEN attempts + 1 >= 5 THEN NOW() ELSE consumed_at END
         WHERE email = $1`,
        [email],
      );
      await client.query("COMMIT");
      return res.status(400).json({ error: "The reset code is invalid or expired. Request a new code." });
    }

    const passwordHash = await bcrypt.hash(payload.password, 12);
    const staffAccount = await client.query(
      "SELECT id FROM identity.admin_users WHERE email = $1 FOR UPDATE",
      [email],
    );
    if (staffAccount.rowCount) {
      await client.query(
        "UPDATE identity.admin_users SET password_hash = $2 WHERE id = $1",
        [staffAccount.rows[0].id, passwordHash],
      );
      await client.query(
        "UPDATE members.members SET password_hash = $2 WHERE id = $1 AND archived_at IS NULL",
        [staffAccount.rows[0].id, passwordHash],
      );
    } else {
      const memberAccount = await client.query(
        "UPDATE members.members SET password_hash = $2 WHERE email = $1 AND archived_at IS NULL RETURNING id",
        [email, passwordHash],
      );
      if (!memberAccount.rowCount) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "The reset code is invalid or expired. Request a new code." });
      }
    }
    await client.query(
      "UPDATE identity.password_reset_otps SET consumed_at = NOW() WHERE email = $1",
      [email],
    );
    await client.query("COMMIT");
    return res.json({ message: "Your password was reset. Sign in with your new password." });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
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

function hashResetCode(email, code) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(`${email}:${code}`)
    .digest("hex");
}

function safeHashMatch(storedHash, submittedHash) {
  const stored = Buffer.from(storedHash, "hex");
  const submitted = Buffer.from(submittedHash, "hex");
  return stored.length === submitted.length && timingSafeEqual(stored, submitted);
}

async function deliverPasswordResetCode(email, code, otpHash) {
  try {
    await sendEmail({
      to: email,
      subject: "Fitness Zone password reset code",
      text: `Your Fitness Zone password reset code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    });
  } catch (error) {
    console.error("Could not send a password-reset email:", error.message);
    try {
      await pool.query(
        "DELETE FROM identity.password_reset_otps WHERE email = $1 AND otp_hash = $2",
        [email, otpHash],
      );
    } catch (cleanupError) {
      console.error("Could not remove the undelivered password-reset code:", cleanupError.message);
    }
  }
}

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
