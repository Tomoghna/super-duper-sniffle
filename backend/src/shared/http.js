import multer from "multer";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Invalid request.",
      details: error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    });
  }
  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" || error.code === "LIMIT_FILE_COUNT" ? 413 : 400;
    return res.status(status).json({ error: "Invalid upload.", details: error.message });
  }
  if (error.code === "23505") {
    return res.status(409).json({ error: "A record with these details already exists." });
  }
  if (error.code === "22P02") {
    return res.status(400).json({ error: "A supplied identifier or value is invalid." });
  }
  if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error(`${req.method} ${req.originalUrl} failed:`, error.message);
  return res.status(500).json({ error: "An unexpected server error occurred." });
}

export function notFoundHandler(req, res) {
  return res.status(404).json({ error: "Route not found." });
}

