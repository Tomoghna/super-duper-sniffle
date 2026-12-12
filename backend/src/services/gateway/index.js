import "dotenv/config";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { createProxyMiddleware } from "http-proxy-middleware";
import { requireAdmin, requireMember, validateJwtEnvironment } from "../../shared/auth.js";
import { errorHandler, notFoundHandler } from "../../shared/http.js";

validateJwtEnvironment();

const app = express();
app.set("trust proxy", 1);
app.use(helmet());

const allowedOrigins = (process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
}));

const serviceTargets = [
  { prefix: "/api/auth/", url: process.env.IDENTITY_SERVICE_URL },
  { prefix: "/api/member/payments", url: process.env.BILLING_SERVICE_URL },
  { prefix: "/api/member/", url: process.env.MEMBER_PORTAL_SERVICE_URL },
  { prefix: "/api/admin/push-token", url: process.env.MEMBER_PORTAL_SERVICE_URL },
  { prefix: "/api/admin/announcements", url: process.env.MEMBER_PORTAL_SERVICE_URL },
  { prefix: "/api/admin/notifications", url: process.env.MEMBER_PORTAL_SERVICE_URL },
  { prefix: "/api/members", url: process.env.MEMBERS_SERVICE_URL },
  { prefix: "/api/plans", url: process.env.MEMBERS_SERVICE_URL },
  { prefix: "/api/attendance", url: process.env.ATTENDANCE_SERVICE_URL },
  { prefix: "/api/payments/razorpay/verify", url: process.env.BILLING_SERVICE_URL },
  { prefix: "/api/payments", url: process.env.BILLING_SERVICE_URL },
  { prefix: "/checkout/", url: process.env.BILLING_SERVICE_URL },
];

const proxy = createProxyMiddleware({
  router(req) {
    const route = serviceTargets.find((item) => req.originalUrl.startsWith(item.prefix));
    return route?.url;
  },
  pathRewrite(_path, req) {
    return req.originalUrl.replace(/^\/api/, "");
  },
  changeOrigin: true,
  on: {
    error(error, req, res) {
      console.error(`Upstream request failed for ${req.method} ${req.originalUrl}:`, error.message);
      if (res.headersSent) return;
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "A backend service is temporarily unavailable." }));
    },
  },
});

app.get("/health", (req, res) => res.json({ status: "ok", service: "gateway" }));
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/") && !req.path.startsWith("/checkout/")) return next();
  const route = serviceTargets.find((item) => req.path.startsWith(item.prefix));
  if (!route) return notFoundHandler(req, res);
  if ((req.method === "POST" && req.path === "/api/auth/login")
    || (req.method === "POST" && req.path === "/api/auth/password-reset/request")
    || (req.method === "POST" && req.path === "/api/auth/password-reset/complete")
    || (req.method === "POST" && req.path === "/api/payments/razorpay/verify")
    || (req.method === "GET" && req.path.startsWith("/checkout/"))) {
    return proxy(req, res, next);
  }
  if (req.path.startsWith("/api/member/")) {
    return requireMember(req, res, () => proxy(req, res, next));
  }
  return requireAdmin(req, res, () => proxy(req, res, next));
});
app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.API_PORT || process.env.PORT || 4000);
app.listen(port, "0.0.0.0", () => console.log(`API gateway listening on ${port}`));
