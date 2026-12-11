import { timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

export function createAdminToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role },
    jwtSecret(),
    { subject: user.id, issuer: "fitness-zone", expiresIn: "12h" },
  );
}

export function createMemberToken(member) {
  return jwt.sign(
    { email: member.email, role: "member" },
    jwtSecret(),
    { subject: member.id, issuer: "fitness-zone", expiresIn: "12h" },
  );
}

export function requireAdmin(req, res, next) {
  return requireRoles(req, res, next, ["admin", "trainer"]);
}

export function requireAdministrator(req, res, next) {
  return requireRoles(req, res, next, ["admin"]);
}

export function requireMember(req, res, next) {
  return requireRoles(req, res, next, ["member"]);
}

function requireRoles(req, res, next, allowedRoles) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const claims = jwt.verify(token, jwtSecret(), { issuer: "fitness-zone" });
    if (typeof claims !== "object" || !allowedRoles.includes(claims.role) || typeof claims.sub !== "string") {
      const requiredRole = allowedRoles.length > 1 ? "Administrator or trainer" : allowedRoles[0] === "admin" ? "Administrator" : "Member";
      return res.status(403).json({ error: `${requiredRole} access required.` });
    }
    if (claims.role === "admin" || claims.role === "trainer") {
      req.admin = { id: claims.sub, email: claims.email, role: claims.role };
    } else {
      req.member = { id: claims.sub, email: claims.email };
    }
    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ error: "Session expired. Sign in again." });
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: "Invalid authentication token." });
    }
    return next(error);
  }
}

export function requireServiceToken(req, res, next) {
  const expected = process.env.SERVICE_TOKEN;
  const received = req.get("x-service-token") || "";
  if (!expected || !received) {
    return res.status(403).json({ error: "Service authentication required." });
  }
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length || !timingSafeEqual(expectedBuffer, receivedBuffer)) {
    return res.status(403).json({ error: "Invalid service credentials." });
  }
  return next();
}

export function validateJwtEnvironment() {
  jwtSecret();
}

export function validateServiceTokenEnvironment() {
  const token = process.env.SERVICE_TOKEN;
  if (!token || Buffer.byteLength(token) < 32) {
    throw new Error("SERVICE_TOKEN must contain at least 32 bytes.");
  }
}
