import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import {
  requireServiceToken,
  validateJwtEnvironment,
  validateServiceTokenEnvironment,
} from "../../shared/auth.js";
import { requireActiveStaff, requireCurrentAdministrator } from "../../shared/active-auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, HttpError, notFoundHandler } from "../../shared/http.js";
import {
  readEncryptedPhoto,
  removeEncryptedPhoto,
  validatePhotoEncryptionEnvironment,
  writeEncryptedPhoto,
} from "../../shared/photo-storage.js";

validateJwtEnvironment();
validateServiceTokenEnvironment();
validatePhotoEncryptionEnvironment();

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 2, fields: 1 },
});
const memberPhotos = upload.fields([
  { name: "passportPhoto", maxCount: 1 },
  { name: "aadhaarPhoto", maxCount: 1 },
]);

const optionalDate = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidDateKey, "Enter a valid calendar date.")
    .nullable(),
);
const optionalMeasurement = z.preprocess(
  (value) => value === "" || value === undefined || value === null ? null : Number(value),
  z.number().positive().max(1000).nullable(),
);
const memberSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(1).max(24),
  plan: z.string().trim().min(1).max(50),
  dateOfBirth: optionalDate,
  heightCm: optionalMeasurement,
  weightKg: optionalMeasurement,
  address: z.string().trim().max(300).optional().default(""),
  emergencyContactName: z.string().trim().max(80).optional().default(""),
  emergencyContactPhone: z.string().trim().max(24).optional().default(""),
  password: z.string().min(12).max(200),
});
const planSchema = z.object({
  name: z.string().trim().min(1).max(50),
  price: z.number().int().positive(),
  durationMonths: z.number().int().positive().max(1200),
  description: z.string().trim().max(160).optional().default(""),
});
const extensionSchema = z.object({
  paymentId: z.string().uuid(),
  planName: z.string().min(1).max(50),
  durationMonths: z.number().int().positive().max(1200),
});
const memberRoleSchema = z.object({ role: z.enum(["admin", "trainer", "member"]) });
const uuidSchema = z.string().uuid();
const allowedPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => res.json({ status: "ok", service: "members" }));

app.get("/members", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(`${memberSelect} WHERE m.archived_at IS NULL ORDER BY m.joined_at DESC`);
  return res.json(rows.map(memberDto));
}));

app.post("/members", requireActiveStaff, memberPhotos, asyncRoute(async (req, res) => {
  let submittedMember;
  try {
    submittedMember = JSON.parse(req.body.member || "");
  } catch {
    throw new HttpError(400, "Member details must be valid JSON.");
  }
  const member = memberSchema.parse(submittedMember);
  const files = req.files || {};
  const aadhaarFile = files.aadhaarPhoto?.[0];
  if (!aadhaarFile) throw new HttpError(400, "An Aadhaar card photo is required.");

  const client = await pool.connect();
  const storedPhotoIds = [];
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const planResult = await client.query(
      "SELECT duration_months FROM members.plans WHERE name = $1",
      [member.plan],
    );
    if (!planResult.rows[0]) throw new HttpError(400, "Choose an available membership plan.");
    const staffAccount = await client.query(
      "SELECT id FROM identity.admin_users WHERE email = $1",
      [member.email.toLowerCase()],
    );
    if (staffAccount.rowCount) throw new HttpError(409, "This email is already used by a staff account.");

    const memberId = randomUUID();
    const photoFiles = [
      ...(files.passportPhoto?.[0] ? [{ kind: "passport", file: files.passportPhoto[0] }] : []),
      { kind: "aadhaar", file: aadhaarFile },
    ];
    const photoMetadata = [];
    for (const { kind, file } of photoFiles) {
      const detectedType = await fileTypeFromBuffer(file.buffer);
      if (!detectedType || !allowedPhotoTypes.has(detectedType.mime)) {
        throw new HttpError(415, "Photos must be JPEG, PNG, or WebP images.");
      }
      const photoId = randomUUID();
      await writeEncryptedPhoto(photoId, file.buffer);
      storedPhotoIds.push(photoId);
      photoMetadata.push({ id: photoId, kind, mimeType: detectedType.mime });
    }

    await client.query(
      `INSERT INTO members.members (
        id, name, email, phone, plan_name, expires_at, password_hash, date_of_birth,
        height_cm, weight_kg, address, emergency_contact_name, emergency_contact_phone
      ) VALUES (
        $1, $2, $3, $4, $5, NOW() + ($6::int * INTERVAL '1 month'), $7, $8,
        $9, $10, $11, $12, $13
      )`,
      [
        memberId,
        member.name,
        member.email.toLowerCase(),
        member.phone,
        member.plan,
        planResult.rows[0].duration_months,
        await bcrypt.hash(member.password, 12),
        member.dateOfBirth,
        member.heightCm,
        member.weightKg,
        member.address,
        member.emergencyContactName,
        member.emergencyContactPhone,
      ],
    );
    for (const photo of photoMetadata) {
      await client.query(
        "INSERT INTO members.member_photos (id, member_id, kind, mime_type) VALUES ($1, $2, $3, $4)",
        [photo.id, memberId, photo.kind, photo.mimeType],
      );
    }

    const createdMember = await getMemberById(client, memberId);
    await client.query("COMMIT");
    transactionOpen = false;
    return res.status(201).json(createdMember);
  } catch (error) {
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Could not roll back member creation:", rollbackError.message);
      }
    }
    for (const photoId of storedPhotoIds) {
      try {
        await removeEncryptedPhoto(photoId);
      } catch (cleanupError) {
        console.error("Could not remove an unreferenced encrypted photo:", cleanupError.message);
      }
    }
    throw error;
  } finally {
    client.release();
  }
}));

app.patch("/members/:memberId/role", requireCurrentAdministrator, asyncRoute(async (req, res) => {
  const memberId = uuidSchema.parse(req.params.memberId).toLowerCase();
  const { role } = memberRoleSchema.parse(req.body);
  if (memberId === req.admin.id && role !== "admin") {
    throw new HttpError(409, "You cannot remove your own administrator role.");
  }

  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const memberResult = await client.query(
      `SELECT id, email, password_hash
       FROM members.members
       WHERE id = $1 AND archived_at IS NULL
       FOR UPDATE`,
      [memberId],
    );
    const member = memberResult.rows[0];
    if (!member) throw new HttpError(404, "Member not found.");
    if (!member.password_hash) throw new HttpError(409, "Set a member-app password before assigning a role.");

    await client.query(
      `INSERT INTO identity.admin_users (id, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE
       SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
      [member.id, member.email, member.password_hash, role],
    );
    await client.query(
      "UPDATE members.members SET account_role = $2 WHERE id = $1",
      [memberId, role],
    );

    const updatedMember = await getMemberById(client, memberId);
    await client.query("COMMIT");
    transactionOpen = false;
    return res.json(updatedMember);
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.delete("/members/:memberId", requireCurrentAdministrator, asyncRoute(async (req, res) => {
  const memberId = uuidSchema.parse(req.params.memberId);
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const memberResult = await client.query(
      `SELECT account_role FROM members.members
       WHERE id = $1 AND archived_at IS NULL
       FOR UPDATE`,
      [memberId],
    );
    const member = memberResult.rows[0];
    if (!member) throw new HttpError(404, "Member not found.");
    if (member.account_role !== "member") {
      throw new HttpError(409, "Change this account to Member before archiving it.");
    }

    await client.query(
      "UPDATE members.members SET archived_at = NOW(), password_hash = NULL WHERE id = $1",
      [memberId],
    );
    await client.query(
      "UPDATE identity.admin_users SET password_hash = $2 WHERE id = $1",
      [memberId, await bcrypt.hash(randomUUID(), 12)],
    );
    await client.query("COMMIT");
    transactionOpen = false;
    return res.json({ archived: true, memberId });
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.patch("/members/:memberId/password", requireActiveStaff, asyncRoute(async (req, res) => {
  const body = z.object({ password: z.string().min(12).max(200) }).parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  const memberId = uuidSchema.parse(req.params.memberId);
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const result = await client.query(
      "UPDATE members.members SET password_hash = $2 WHERE id = $1 AND archived_at IS NULL RETURNING id",
      [memberId, passwordHash],
    );
    if (!result.rowCount) throw new HttpError(404, "Member not found.");
    await client.query(
      "UPDATE identity.admin_users SET password_hash = $2 WHERE id = $1",
      [memberId, passwordHash],
    );
    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return res.json({ updated: true });
}));

app.get("/members/:memberId/photos/:kind", requireActiveStaff, asyncRoute(async (req, res) => {
  const { memberId, kind } = req.params;
  if (!["passport", "aadhaar"].includes(kind)) throw new HttpError(404, "Photo not found.");
  const { rows } = await pool.query(
    "SELECT id, mime_type FROM members.member_photos WHERE member_id = $1 AND kind = $2",
    [memberId, kind],
  );
  const photo = rows[0];
  if (!photo) throw new HttpError(404, "Photo not found.");
  const contents = await readEncryptedPhoto(photo.id);
  res.set({
    "Content-Type": photo.mime_type,
    "Content-Length": contents.length,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  });
  return res.send(contents);
}));

app.patch("/members/:memberId/suspend", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE members.members
     SET suspended_at = NOW()
     WHERE id = $1 AND archived_at IS NULL AND suspended_at IS NULL AND expires_at > NOW()
     RETURNING id`,
    [req.params.memberId],
  );
  if (!rows[0]) {
    const exists = await pool.query("SELECT id FROM members.members WHERE id = $1 AND archived_at IS NULL", [req.params.memberId]);
    if (!exists.rowCount) throw new HttpError(404, "Member not found.");
    throw new HttpError(409, "This membership cannot be suspended.");
  }
  return res.json(await getMemberById(pool, req.params.memberId));
}));

app.patch("/members/:memberId/restore", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    "UPDATE members.members SET suspended_at = NULL WHERE id = $1 AND archived_at IS NULL AND suspended_at IS NOT NULL RETURNING id",
    [req.params.memberId],
  );
  if (!rows[0]) {
    const exists = await pool.query("SELECT id FROM members.members WHERE id = $1 AND archived_at IS NULL", [req.params.memberId]);
    if (!exists.rowCount) throw new HttpError(404, "Member not found.");
    throw new HttpError(409, "This membership is not suspended.");
  }
  return res.json(await getMemberById(pool, req.params.memberId));
}));

app.get("/internal/members/:memberId", requireServiceToken, asyncRoute(async (req, res) => {
  const member = await getMemberById(pool, req.params.memberId);
  if (!member) throw new HttpError(404, "Member not found.");
  return res.json({ member });
}));

app.post("/internal/members/:memberId/extend", requireServiceToken, asyncRoute(async (req, res) => {
  const extension = extensionSchema.parse(req.body);
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const inserted = await client.query(
      `INSERT INTO members.membership_events (payment_id, member_id, plan_name, duration_months)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (payment_id) DO NOTHING
       RETURNING payment_id`,
      [extension.paymentId, req.params.memberId, extension.planName, extension.durationMonths],
    );
    const event = await client.query(
      "SELECT member_id, plan_name, duration_months FROM members.membership_events WHERE payment_id = $1",
      [extension.paymentId],
    );
    if (!event.rows[0]
      || event.rows[0].member_id !== req.params.memberId
      || event.rows[0].plan_name !== extension.planName
      || event.rows[0].duration_months !== extension.durationMonths) {
      throw new HttpError(409, "This payment was already applied with different membership details.");
    }

    if (inserted.rowCount) {
      const updated = await client.query(
        `UPDATE members.members
         SET plan_name = $2,
             expires_at = GREATEST(expires_at, NOW()) + ($3::int * INTERVAL '1 month')
         WHERE id = $1 AND archived_at IS NULL
         RETURNING id`,
        [req.params.memberId, extension.planName, extension.durationMonths],
      );
      if (!updated.rowCount) throw new HttpError(404, "Member not found.");
    }

    const member = await getMemberById(client, req.params.memberId);
    await client.query("COMMIT");
    transactionOpen = false;
    return res.json({ member, applied: Boolean(inserted.rowCount) });
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.get("/plans", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM members.plans ORDER BY duration_months, name");
  return res.json(rows.map(planDto));
}));

app.post("/plans", requireActiveStaff, asyncRoute(async (req, res) => {
  const plan = planSchema.parse(req.body);
  const { rows } = await pool.query(
    `INSERT INTO members.plans (name, price, duration_months, description)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [plan.name, plan.price, plan.durationMonths, plan.description],
  );
  return res.status(201).json(planDto(rows[0]));
}));

app.patch("/plans/:planName", requireActiveStaff, asyncRoute(async (req, res) => {
  const plan = planSchema.parse(req.body);
  const { rows } = await pool.query(
    `UPDATE members.plans
     SET name = $2, price = $3, duration_months = $4, description = $5, updated_at = NOW()
     WHERE name = $1
     RETURNING *`,
    [req.params.planName, plan.name, plan.price, plan.durationMonths, plan.description],
  );
  if (!rows[0]) throw new HttpError(404, "Plan not found.");
  return res.json(planDto(rows[0]));
}));

app.delete("/plans/:planName", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query("DELETE FROM members.plans WHERE name = $1 RETURNING name", [req.params.planName]);
  if (!rows[0]) throw new HttpError(404, "Plan not found.");
  return res.json({ removed: rows[0].name });
}));

app.use(notFoundHandler);
app.use(errorHandler);

const memberSelect = `SELECT m.*,
  (SELECT id FROM members.member_photos WHERE member_id = m.id AND kind = 'passport') AS passport_photo_id,
  (SELECT id FROM members.member_photos WHERE member_id = m.id AND kind = 'aadhaar') AS aadhaar_photo_id
  FROM members.members m`;

async function getMemberById(database, memberId) {
  const { rows } = await database.query(`${memberSelect} WHERE m.id = $1 AND m.archived_at IS NULL`, [memberId]);
  return rows[0] ? memberDto(rows[0]) : null;
}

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
    role: row.account_role || "member",
    archivedAt: row.archived_at,
    passportPhotoUrl: row.passport_photo_id ? `/api/members/${row.id}/photos/passport` : null,
    aadhaarPhotoUrl: row.aadhaar_photo_id ? `/api/members/${row.id}/photos/aadhaar` : null,
    dateOfBirth: row.date_of_birth,
    heightCm: row.height_cm === null ? "" : String(row.height_cm),
    weightKg: row.weight_kg === null ? "" : String(row.weight_kg),
    address: row.address,
    emergencyContactName: row.emergency_contact_name,
    emergencyContactPhone: row.emergency_contact_phone,
  };
}

function planDto(row) {
  const duration = Number(row.duration_months);
  return {
    name: row.name,
    price: Number(row.price),
    durationMonths: duration,
    duration: `${duration} ${duration === 1 ? "month" : "months"}`,
    description: row.description,
  };
}

function isValidDateKey(value) {
  if (typeof value !== "string") return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const port = Number(process.env.PORT || 4102);
app.listen(port, "0.0.0.0", () => console.log(`Members service listening on ${port}`));
