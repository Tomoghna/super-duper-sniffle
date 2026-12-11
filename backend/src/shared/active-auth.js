import { pool } from "./db.js";
import { requireAdmin, requireMember } from "./auth.js";

export function requireActiveMember(req, res, next) {
  return requireMember(req, res, () => {
    pool.query(
      "SELECT 1 FROM members.members WHERE id = $1 AND account_role = 'member' AND archived_at IS NULL",
      [req.member.id],
    ).then(({ rowCount }) => {
      if (!rowCount) return res.status(401).json({ error: "Member access changed. Sign in again." });
      return next();
    }).catch(next);
  });
}

export function requireCurrentAdministrator(req, res, next) {
  return requireActiveStaff(req, res, () => {
    if (req.admin.role !== "admin") {
      return res.status(403).json({ error: "Administrator access required." });
    }
    return next();
  });
}

export function requireActiveStaff(req, res, next) {
  return requireAdmin(req, res, () => {
    pool.query(
      "SELECT role FROM identity.admin_users WHERE id = $1",
      [req.admin.id],
    ).then(({ rows }) => {
      if (!rows[0] || rows[0].role !== req.admin.role) {
        return res.status(401).json({ error: "Staff role changed. Sign in again." });
      }
      return next();
    }).catch(next);
  });
}
