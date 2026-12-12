import "dotenv/config";
import { readFile } from "node:fs/promises";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { validateJwtEnvironment } from "../../shared/auth.js";
import { requireActiveMember, requireActiveStaff } from "../../shared/active-auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, HttpError, notFoundHandler } from "../../shared/http.js";
import { sendExpoPushNotifications } from "../../shared/expo-push.js";
import { sendNotificationEmails } from "../../shared/email.js";
import { notifyMember } from "../../shared/member-notifications.js";

validateJwtEnvironment();

const migrationUrl = new URL("../../../db/migrations/002-member-app.sql", import.meta.url);
await pool.query(await readFile(migrationUrl, "utf8"));

const app = express();
const announcementSchema = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(2000),
});
const foodSchema = z.object({
  foodName: z.string().trim().min(1).max(100),
  calories: z.number().int().positive().max(20000),
  mealType: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]),
});
const stepsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateKey),
  steps: z.number().int().min(0).max(200000),
});
const pushTokenSchema = z.object({
  token: z.string().min(20).max(512).regex(/^ExponentPushToken\[[^\]]+\]$|^ExpoPushToken\[[^\]]+\]$/),
});
const messageSchema = z.object({ body: z.string().trim().min(1).max(500) });

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "64kb" }));

app.get("/health", (req, res) => res.json({ status: "ok", service: "member-portal" }));

app.get("/member/me", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, email, phone, plan_name, joined_at, expires_at, suspended_at,
            date_of_birth, height_cm, weight_kg, address, emergency_contact_name,
            emergency_contact_phone
     FROM members.members WHERE id = $1`,
    [req.member.id],
  );
  if (!rows[0]) throw new HttpError(404, "Member account not found.");
  return res.json(memberDto(rows[0]));
}));

app.get("/member/plans", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT name, price, duration_months, description FROM members.plans ORDER BY duration_months, name",
  );
  return res.json(rows.map((row) => ({
    name: row.name,
    price: Number(row.price),
    durationMonths: row.duration_months,
    duration: `${row.duration_months} ${row.duration_months === 1 ? "month" : "months"}`,
    description: row.description,
  })));
}));

app.get("/member/attendance", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, visit_date, checked_in_at, checked_out_at
     FROM attendance.visits WHERE member_id = $1
     ORDER BY checked_in_at DESC LIMIT 50`,
    [req.member.id],
  );
  return res.json(rows.map((row) => ({
    id: row.id,
    date: row.visit_date,
    checkedInAt: row.checked_in_at,
    checkedOutAt: row.checked_out_at,
  })));
}));

app.get("/member/card/qr", requireActiveMember, asyncRoute(async (req, res) => {
  const member = await pool.query("SELECT id FROM members.members WHERE id = $1", [req.member.id]);
  if (!member.rowCount) throw new HttpError(404, "Member account not found.");
  const { default: QRCode } = await import("qrcode");
  const image = await QRCode.toBuffer(`fitness-zone:member:${req.member.id}`, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
  });
  res.set({
    "Content-Type": "image/png",
    "Content-Length": image.length,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(image);
}));

app.get("/member/announcements", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.title, a.body, a.created_at, u.email AS author
     FROM members.announcements a
     JOIN identity.admin_users u ON u.id = a.posted_by
     ORDER BY a.created_at DESC LIMIT 100`,
  );
  return res.json(rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    author: row.author,
  })));
}));

app.get("/member/chat", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, member_id, body, sent_at
     FROM (
       SELECT c.id, c.member_id, c.body, c.sent_at
       FROM members.group_messages c
       ORDER BY c.sent_at DESC LIMIT 100
     ) recent
     ORDER BY sent_at ASC`,
  );
  const { rows: memberRows } = await pool.query(
    "SELECT id, name FROM members.members WHERE id = ANY($1::uuid[])",
    [rows.map((row) => row.member_id)],
  );
  const names = new Map(memberRows.map((row) => [row.id, row.name]));
  return res.json(rows.map((row) => ({
    id: row.id,
    memberId: row.member_id,
    memberName: names.get(row.member_id) || "Member",
    body: row.body,
    sentAt: row.sent_at,
    isMine: row.member_id === req.member.id,
  })));
}));

app.post("/member/chat", requireActiveMember, asyncRoute(async (req, res) => {
  const { body } = messageSchema.parse(req.body);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const memberResult = await client.query(
      "SELECT chat_last_sent_at FROM members.members WHERE id = $1 FOR UPDATE",
      [req.member.id],
    );
    if (!memberResult.rows[0]) throw new HttpError(404, "Member account not found.");
    const lastSentAt = memberResult.rows[0].chat_last_sent_at;
    if (lastSentAt) {
      const waitSeconds = Math.ceil((new Date(lastSentAt).getTime() + 10 * 60 * 1000 - Date.now()) / 1000);
      if (waitSeconds > 0) {
        await client.query("ROLLBACK");
        res.set("Retry-After", String(waitSeconds));
        return res.status(429).json({
          error: "You can send another group message after the 10-minute cooldown.",
          retryAfterSeconds: waitSeconds,
        });
      }
    }

    const { rows } = await client.query(
      "INSERT INTO members.group_messages (member_id, body) VALUES ($1, $2) RETURNING id, body, sent_at",
      [req.member.id, body],
    );
    await client.query(
      "UPDATE members.members SET chat_last_sent_at = $2 WHERE id = $1",
      [req.member.id, rows[0].sent_at],
    );
    await client.query("COMMIT");
    return res.status(201).json({
      id: rows[0].id,
      memberId: req.member.id,
      memberName: "You",
      body: rows[0].body,
      sentAt: rows[0].sent_at,
      isMine: true,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.get("/member/food", requireActiveMember, asyncRoute(async (req, res) => {
  const date = queryDate(req.query.date);
  const { rows } = await pool.query(
    `SELECT id, food_name, calories, meal_type, logged_at
     FROM members.food_logs
     WHERE member_id = $1 AND logged_at::date = $2::date
     ORDER BY logged_at DESC`,
    [req.member.id, date],
  );
  return res.json(rows.map(foodDto));
}));

app.post("/member/food", requireActiveMember, asyncRoute(async (req, res) => {
  const food = foodSchema.parse(req.body);
  const { rows } = await pool.query(
    `INSERT INTO members.food_logs (member_id, food_name, calories, meal_type)
     VALUES ($1, $2, $3, $4)
     RETURNING id, food_name, calories, meal_type, logged_at`,
    [req.member.id, food.foodName, food.calories, food.mealType],
  );
  return res.status(201).json(foodDto(rows[0]));
}));

app.get("/member/steps", requireActiveMember, asyncRoute(async (req, res) => {
  const date = queryDate(req.query.date);
  const { rows } = await pool.query(
    "SELECT steps, activity_date FROM members.daily_steps WHERE member_id = $1 AND activity_date = $2::date",
    [req.member.id, date],
  );
  return res.json({ date, steps: rows[0]?.steps || 0 });
}));

app.put("/member/steps", requireActiveMember, asyncRoute(async (req, res) => {
  const payload = stepsSchema.parse(req.body);
  const { rows } = await pool.query(
    `INSERT INTO members.daily_steps (member_id, activity_date, steps)
     VALUES ($1, $2::date, $3)
     ON CONFLICT (member_id, activity_date) DO UPDATE
     SET steps = GREATEST(members.daily_steps.steps, EXCLUDED.steps), updated_at = NOW()
     RETURNING activity_date, steps`,
    [req.member.id, payload.date, payload.steps],
  );
  return res.json({ date: rows[0].activity_date, steps: rows[0].steps });
}));

app.get("/member/notifications", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, type, title, body, data, created_at, read_at
     FROM members.notifications WHERE member_id = $1
     ORDER BY created_at DESC LIMIT 100`,
    [req.member.id],
  );
  return res.json(rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data,
    createdAt: row.created_at,
    readAt: row.read_at,
  })));
}));

app.patch("/member/notifications/:notificationId/read", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE members.notifications SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND member_id = $2 RETURNING id, read_at`,
    [req.params.notificationId, req.member.id],
  );
  if (!rows[0]) throw new HttpError(404, "Notification not found.");
  return res.json({ id: rows[0].id, readAt: rows[0].read_at });
}));

app.post("/member/push-token", requireActiveMember, asyncRoute(async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await pool.query(
    `INSERT INTO members.push_tokens (member_id, token) VALUES ($1, $2)
     ON CONFLICT (token) DO UPDATE SET member_id = EXCLUDED.member_id`,
    [req.member.id, token],
  );
  return res.status(204).end();
}));

app.delete("/member/push-token", requireActiveMember, asyncRoute(async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await pool.query(
    "DELETE FROM members.push_tokens WHERE member_id = $1 AND token = $2",
    [req.member.id, token],
  );
  return res.status(204).end();
}));

app.get("/admin/notifications", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, type, title, body, data, created_at, read_at
     FROM identity.admin_notifications WHERE admin_id = $1
     ORDER BY created_at DESC LIMIT 100`,
    [req.admin.id],
  );
  return res.json(rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data,
    createdAt: row.created_at,
    readAt: row.read_at,
  })));
}));

app.patch("/admin/notifications/:notificationId/read", requireActiveStaff, asyncRoute(async (req, res) => {
  const notificationId = z.string().uuid().parse(req.params.notificationId);
  const { rows } = await pool.query(
    `UPDATE identity.admin_notifications SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND admin_id = $2 RETURNING id, read_at`,
    [notificationId, req.admin.id],
  );
  if (!rows[0]) throw new HttpError(404, "Notification not found.");
  return res.json({ id: rows[0].id, readAt: rows[0].read_at });
}));

app.post("/admin/push-token", requireActiveStaff, asyncRoute(async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await pool.query(
    `INSERT INTO identity.admin_push_tokens (admin_id, token) VALUES ($1, $2)
     ON CONFLICT (token) DO UPDATE SET admin_id = EXCLUDED.admin_id`,
    [req.admin.id, token],
  );
  return res.status(204).end();
}));

app.delete("/admin/push-token", requireActiveStaff, asyncRoute(async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await pool.query(
    "DELETE FROM identity.admin_push_tokens WHERE admin_id = $1 AND token = $2",
    [req.admin.id, token],
  );
  return res.status(204).end();
}));

app.get("/admin/announcements", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.title, a.body, a.created_at, u.email AS author
     FROM members.announcements a
     JOIN identity.admin_users u ON u.id = a.posted_by
     ORDER BY a.created_at DESC LIMIT 100`,
  );
  return res.json(rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    author: row.author,
  })));
}));

app.post("/admin/announcements", requireActiveStaff, asyncRoute(async (req, res) => {
  const announcement = announcementSchema.parse(req.body);
  const { rows } = await pool.query(
    `INSERT INTO members.announcements (title, body, posted_by)
     VALUES ($1, $2, $3) RETURNING id, title, body, created_at`,
    [announcement.title, announcement.body, req.admin.id],
  );
  const savedAnnouncement = rows[0];
  void sendExpoPushNotifications(
    pool,
    `SELECT tokens.token
     FROM members.push_tokens tokens
     JOIN members.members members ON members.id = tokens.member_id
     WHERE members.account_role = 'member' AND members.archived_at IS NULL`,
    [],
    {
      title: savedAnnouncement.title,
      body: savedAnnouncement.body,
      data: { screen: "announcements", announcementId: savedAnnouncement.id },
    },
    (token) => pool.query("DELETE FROM members.push_tokens WHERE token = $1", [token]),
  );
  void sendNotificationEmails(
    pool,
    "SELECT email FROM members.members WHERE account_role = 'member' AND archived_at IS NULL",
    [],
    { title: savedAnnouncement.title, body: savedAnnouncement.body },
  );
  return res.status(201).json({
    ...savedAnnouncement,
    createdAt: savedAnnouncement.created_at,
    author: req.admin.email,
  });
}));

app.use(notFoundHandler);
app.use(errorHandler);

function memberDto(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    plan: row.plan_name,
    joined: row.joined_at,
    expires: row.expires_at,
    suspendedAt: row.suspended_at,
    dateOfBirth: row.date_of_birth,
    heightCm: row.height_cm === null ? "" : String(row.height_cm),
    weightKg: row.weight_kg === null ? "" : String(row.weight_kg),
    address: row.address,
    emergencyContactName: row.emergency_contact_name,
    emergencyContactPhone: row.emergency_contact_phone,
    cardQrUrl: "/api/member/card/qr",
  };
}

function foodDto(row) {
  return {
    id: row.id,
    foodName: row.food_name,
    calories: row.calories,
    mealType: row.meal_type,
    loggedAt: row.logged_at,
  };
}

function queryDate(value) {
  const date = value === undefined ? new Date().toISOString().slice(0, 10) : value;
  if (!isValidDateKey(date)) throw new HttpError(400, "Date must use a valid YYYY-MM-DD date.");
  return date;
}

function isValidDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function sendExpiryReminders() {
  for (const daysBefore of [7, 1, 0]) {
    const { rows } = await pool.query(
      `SELECT id, name, expires_at::date::text AS expiry_date
       FROM members.members
       WHERE expires_at::date = CURRENT_DATE + $1::integer`,
      [daysBefore],
    );
    for (const member of rows) {
      const suffix = daysBefore === 0 ? "today" : `in ${daysBefore} day${daysBefore === 1 ? "" : "s"}`;
      await notifyMember(pool, {
        memberId: member.id,
        type: "payment_due",
        title: daysBefore === 0 ? "Membership expires today" : "Membership expiry reminder",
        body: `Your Fitness Zone membership expires ${suffix}.`,
        data: { screen: "payments" },
        sourceKey: `expiry:${member.id}:${member.expiry_date}:${daysBefore}`,
      });
    }
  }
}

const port = Number(process.env.PORT || 4105);
app.listen(port, "0.0.0.0", () => console.log(`Member portal listening on ${port}`));
void sendExpiryReminders().catch((error) => {
  console.error("Initial membership reminder scan failed:", error.message);
});
setInterval(() => {
  void sendExpiryReminders().catch((error) => {
    console.error("Membership reminder scan failed:", error.message);
  });
}, 60 * 60 * 1000).unref();
