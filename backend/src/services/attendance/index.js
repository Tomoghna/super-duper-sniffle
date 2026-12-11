import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { requireAdmin, validateJwtEnvironment } from "../../shared/auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, HttpError, notFoundHandler } from "../../shared/http.js";
import { notifyMember } from "../../shared/member-notifications.js";

validateJwtEnvironment();

const app = express();
const checkinSchema = z.object({ memberId: z.string().uuid() });
const uuidSchema = z.string().uuid();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "16kb" }));

app.get("/health", (req, res) => res.json({ status: "ok", service: "attendance" }));

app.get("/attendance", requireAdmin, asyncRoute(async (req, res) => {
  const date = req.query.date;
  if (date !== undefined && !isValidDateKey(date)) {
    throw new HttpError(400, "Date must use YYYY-MM-DD.");
  }
  const query = date
    ? pool.query(
      "SELECT * FROM attendance.visits WHERE visit_date = $1 ORDER BY checked_in_at DESC",
      [date],
    )
    : pool.query("SELECT * FROM attendance.visits ORDER BY checked_in_at DESC");
  const { rows } = await query;
  return res.json(rows.map(visitDto));
}));

app.post("/attendance/check-in", requireAdmin, asyncRoute(async (req, res) => {
  const { memberId } = checkinSchema.parse(req.body);
  const memberResult = await pool.query(
    "SELECT id, suspended_at, expires_at FROM members.members WHERE id = $1",
    [memberId],
  );
  const member = memberResult.rows[0];
  if (!member) throw new HttpError(404, "Member not found.");
  if (member.suspended_at || member.expires_at <= new Date()) {
    throw new HttpError(409, "This member is not eligible for check-in.");
  }

  const { rows } = await pool.query(
    "INSERT INTO attendance.visits (member_id) VALUES ($1) RETURNING *",
    [memberId],
  );
  await notifyMember(pool, {
    memberId,
    type: "check_in",
    title: "Check-in recorded",
    body: "Your gym check-in has been recorded.",
    data: { screen: "home" },
    sourceKey: `check-in:${rows[0].id}`,
  });
  return res.status(201).json(visitDto(rows[0]));
}));

app.patch("/attendance/:visitId/check-out", requireAdmin, asyncRoute(async (req, res) => {
  const visitId = uuidSchema.parse(req.params.visitId);
  const { rows } = await pool.query(
    `UPDATE attendance.visits
     SET checked_out_at = NOW()
     WHERE id = $1 AND checked_out_at IS NULL AND checked_in_at <= NOW()
     RETURNING *`,
    [visitId],
  );
  if (!rows[0]) {
    const existing = await pool.query("SELECT id FROM attendance.visits WHERE id = $1", [visitId]);
    if (!existing.rowCount) throw new HttpError(404, "Visit not found.");
    throw new HttpError(409, "This visit has already been checked out.");
  }
  await notifyMember(pool, {
    memberId: rows[0].member_id,
    type: "check_out",
    title: "Check-out recorded",
    body: "Your gym check-out has been recorded.",
    data: { screen: "home" },
    sourceKey: `check-out:${rows[0].id}`,
  });
  return res.json(visitDto(rows[0]));
}));

app.use(notFoundHandler);
app.use(errorHandler);

function visitDto(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    date: row.visit_date,
    checkedInAt: row.checked_in_at,
    checkedOutAt: row.checked_out_at,
  };
}

function isValidDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const port = Number(process.env.PORT || 4103);
app.listen(port, "0.0.0.0", () => console.log(`Attendance service listening on ${port}`));
