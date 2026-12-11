import "dotenv/config";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import {
  validateJwtEnvironment,
  validateServiceTokenEnvironment,
} from "../../shared/auth.js";
import { requireActiveMember, requireActiveStaff } from "../../shared/active-auth.js";
import { pool } from "../../shared/db.js";
import { asyncRoute, errorHandler, HttpError, notFoundHandler } from "../../shared/http.js";
import { notifyAdmins } from "../../shared/admin-notifications.js";
import { notifyMember } from "../../shared/member-notifications.js";

validateJwtEnvironment();
validateServiceTokenEnvironment();

const app = express();
const cashSchema = z.object({
  memberId: z.string().uuid(),
  planName: z.string().trim().min(1).max(50),
});
const onlinePaymentSchema = z.object({ planName: z.string().trim().min(1).max(50) });
const razorpayVerificationSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});
const uuidSchema = z.string().uuid();
const membersServiceUrl = process.env.MEMBERS_SERVICE_URL;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "16kb" }));

app.get("/health", (req, res) => res.json({ status: "ok", service: "billing" }));

app.get("/payments", requireActiveStaff, asyncRoute(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM billing.payments ORDER BY created_at DESC");
  return res.json(rows.map(paymentDto));
}));

app.get("/member/payments", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM billing.payments WHERE member_id = $1 ORDER BY created_at DESC LIMIT 100",
    [req.member.id],
  );
  return res.json(rows.map(paymentDto));
}));

app.post("/member/payments/orders", requireActiveMember, asyncRoute(async (req, res) => {
  const { planName } = onlinePaymentSchema.parse(req.body);
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const publicApiUrl = process.env.PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!keyId || !keySecret || !publicApiUrl) {
    throw new HttpError(503, "Online payments are not configured. Contact the gym.");
  }
  const planResult = await pool.query(
    "SELECT name, price, duration_months FROM members.plans WHERE name = $1",
    [planName],
  );
  const plan = planResult.rows[0];
  if (!plan) throw new HttpError(400, "Choose an available membership plan.");

  const receipt = `fz-${randomUUID()}`;
  let orderResponse;
  try {
    orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: razorpayAuthorization(keyId, keySecret),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Number(plan.price) * 100,
        currency: "INR",
        receipt,
        notes: { memberId: req.member.id, planName: plan.name },
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("Could not reach Razorpay while creating an order:", error.message);
    throw new HttpError(502, "The payment provider is temporarily unavailable.");
  }
  const providerOrder = await orderResponse.json();
  if (!orderResponse.ok || !providerOrder.id) {
    console.error("Razorpay order creation failed:", providerOrder.error?.description || orderResponse.status);
    throw new HttpError(502, "Could not start online payment. Please try again.");
  }

  const { rows } = await pool.query(
    `INSERT INTO billing.payments (
       member_id, amount, method, status, reference, plan_name, duration_months,
       razorpay_order_id
     ) VALUES ($1, $2, 'Razorpay', 'Pending payment', $3, $4, $5, $6)
     RETURNING *`,
    [req.member.id, plan.price, `RZP-${providerOrder.id}`, plan.name, plan.duration_months, providerOrder.id],
  );
  return res.status(201).json({
    ...paymentDto(rows[0]),
    keyId,
    checkoutUrl: `${publicApiUrl}/checkout/${encodeURIComponent(providerOrder.id)}`,
  });
}));

app.get("/member/payments/:paymentId/status", requireActiveMember, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM billing.payments WHERE id = $1 AND member_id = $2",
    [req.params.paymentId, req.member.id],
  );
  if (!rows[0]) throw new HttpError(404, "Payment not found.");
  return res.json(paymentDto(rows[0]));
}));

app.post("/payments/cash", requireActiveStaff, asyncRoute(async (req, res) => {
  const { memberId, planName } = cashSchema.parse(req.body);
  const memberResult = await pool.query(
    "SELECT id, name FROM members.members WHERE id = $1 AND archived_at IS NULL",
    [memberId],
  );
  if (!memberResult.rowCount) throw new HttpError(404, "Member not found.");

  const planResult = await pool.query(
    "SELECT name, price, duration_months FROM members.plans WHERE name = $1",
    [planName],
  );
  const plan = planResult.rows[0];
  if (!plan) throw new HttpError(400, "Choose an available membership plan.");

  const reference = `CASH-${randomUUID()}`;
  const { rows } = await pool.query(
    `INSERT INTO billing.payments (
      member_id, amount, method, status, reference, plan_name, duration_months, recorded_by
    ) VALUES ($1, $2, 'Cash', 'Pending verification', $3, $4, $5, $6)
    RETURNING *`,
    [memberId, plan.price, reference, plan.name, plan.duration_months, req.admin.id],
  );
  await notifyAdmins(pool, {
    type: "payment",
    title: "Cash payment recorded",
    body: `${memberResult.rows[0].name} paid ₹${Number(plan.price).toLocaleString("en-IN")} in cash; verification is pending.`,
    data: { memberId, paymentId: rows[0].id },
    sourceKey: `payment-recorded:${rows[0].id}`,
  });
  return res.status(201).json(paymentDto(rows[0]));
}));

app.get("/checkout/:orderId", asyncRoute(async (req, res) => {
  const orderId = req.params.orderId;
  const { rows } = await pool.query(
    "SELECT amount, plan_name, status FROM billing.payments WHERE razorpay_order_id = $1",
    [orderId],
  );
  const payment = rows[0];
  if (!payment || payment.status !== "Pending payment") throw new HttpError(404, "Payment order is not available.");
  const keyId = process.env.RAZORPAY_KEY_ID;
  if (!keyId) throw new HttpError(503, "Online payments are not configured.");

  const pageData = JSON.stringify({
    key: keyId,
    amount: Number(payment.amount) * 100,
    orderId,
    planName: payment.plan_name,
  }).replace(/</g, "\\u003c");
  res.set({
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline' https://checkout.razorpay.com; style-src 'unsafe-inline'; connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com; frame-src https://api.razorpay.com https://checkout.razorpay.com; img-src 'self' data: https://*.razorpay.com; base-uri 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
  });
  return res.type("html").send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fitness Zone payment</title>
<style>body{font-family:system-ui,sans-serif;background:#f7f4f1;color:#201714;display:grid;place-items:center;min-height:100vh;margin:0}.box{max-width:340px;padding:24px;text-align:center;background:white;border-radius:16px}button{background:#f47b20;border:0;border-radius:9px;padding:14px 20px;font-weight:700;color:#1a1512}</style></head>
<body><main class="box"><h1>Fitness Zone</h1><p id="message">Continue securely to pay for your membership.</p><button id="pay">Pay now</button></main>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script><script>
const payment=${pageData};
document.getElementById("pay").onclick=()=>{
 const checkout=new Razorpay({key:payment.key,amount:payment.amount,currency:"INR",name:"Fitness Zone",description:payment.planName+" membership",order_id:payment.orderId,handler:async(result)=>{
  const message=document.getElementById("message");
  message.textContent="Confirming your payment securely...";
  try{
   const response=await fetch("/api/payments/razorpay/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(result)});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error||"Payment confirmation failed.");
   message.textContent="Payment confirmed. You can return to Fitness Zone.";
   document.getElementById("pay").hidden=true;
  }catch(error){message.textContent=error.message+" Please contact the gym if money was deducted.";}
 }});
 checkout.on("payment.failed",()=>{document.getElementById("message").textContent="Payment was not completed. You may try again."});
 checkout.open();
};
</script></body></html>`);
}));

app.post("/payments/razorpay/verify", asyncRoute(async (req, res) => {
  const details = razorpayVerificationSchema.parse(req.body);
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const keyId = process.env.RAZORPAY_KEY_ID;
  if (!keySecret || !keyId) throw new HttpError(503, "Online payments are not configured.");
  if (!validRazorpaySignature(details, keySecret)) throw new HttpError(400, "Payment signature is invalid.");

  let providerPayment;
  try {
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(details.razorpay_payment_id)}`,
      {
        headers: { Authorization: razorpayAuthorization(keyId, keySecret) },
        signal: AbortSignal.timeout(15000),
      },
    );
    providerPayment = await response.json();
    if (!response.ok) {
      console.error("Razorpay payment lookup failed:", providerPayment.error?.description || response.status);
      throw new HttpError(502, "Could not verify the payment with Razorpay.");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error("Could not reach Razorpay while verifying a payment:", error.message);
    throw new HttpError(502, "The payment provider is temporarily unavailable.");
  }

  const client = await pool.connect();
  let transactionOpen = false;
  let verifiedPayment;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const { rows } = await client.query(
      `SELECT p.*, m.name AS member_name
       FROM billing.payments p
       JOIN members.members m ON m.id = p.member_id
       WHERE p.razorpay_order_id = $1
       FOR UPDATE OF p`,
      [details.razorpay_order_id],
    );
    const payment = rows[0];
    if (!payment) throw new HttpError(404, "Payment order not found.");
    if (providerPayment.order_id !== payment.razorpay_order_id
      || providerPayment.id !== details.razorpay_payment_id
      || Number(providerPayment.amount) !== Number(payment.amount) * 100
      || providerPayment.currency !== "INR"
      || providerPayment.status !== "captured") {
      throw new HttpError(409, "Razorpay has not confirmed a captured payment for this order.");
    }
    if (payment.status === "Paid") {
      verifiedPayment = payment;
      await client.query("COMMIT");
      transactionOpen = false;
    } else {
      if (payment.status !== "Pending payment") throw new HttpError(409, "This payment is no longer pending.");
      const extensionResponse = await fetch(
        `${membersServiceUrl}/internal/members/${payment.member_id}/extend`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-service-token": process.env.SERVICE_TOKEN,
          },
          body: JSON.stringify({
            paymentId: payment.id,
            planName: payment.plan_name,
            durationMonths: payment.duration_months,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const extensionResult = await extensionResponse.json();
      if (!extensionResponse.ok) {
        console.error("Membership activation failed after Razorpay payment:", extensionResult.error || extensionResponse.status);
        throw new HttpError(502, "Payment was received, but membership activation is pending. Contact the gym.");
      }
      const updated = await client.query(
        `UPDATE billing.payments
         SET status = 'Paid', verified_at = NOW(), razorpay_payment_id = $2
         WHERE id = $1 RETURNING *`,
        [payment.id, details.razorpay_payment_id],
      );
      verifiedPayment = updated.rows[0];
      await client.query("COMMIT");
      transactionOpen = false;
      await notifyMember(pool, {
        memberId: payment.member_id,
        type: "payment_confirmed",
        title: "Payment confirmed",
        body: "Your membership payment has been received.",
        data: { screen: "payments" },
        sourceKey: `payment:${payment.id}`,
      });
      await notifyAdmins(pool, {
        type: "payment",
        title: "Membership payment received",
        body: `${payment.member_name} paid ₹${Number(payment.amount).toLocaleString("en-IN")} online.`,
        data: { memberId: payment.member_id, paymentId: payment.id },
        sourceKey: `payment-paid:${payment.id}`,
      });
    }
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return res.json(paymentDto(verifiedPayment));
}));

app.post("/payments/:paymentId/verify", requireActiveStaff, asyncRoute(async (req, res) => {
  const paymentId = uuidSchema.parse(req.params.paymentId);
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const paymentResult = await client.query(
      "SELECT * FROM billing.payments WHERE id = $1 FOR UPDATE",
      [paymentId],
    );
    const payment = paymentResult.rows[0];
    if (!payment) throw new HttpError(404, "Payment not found.");
    if (payment.status === "Paid") {
      const memberResponse = await fetch(
        `${membersServiceUrl}/internal/members/${payment.member_id}`,
        { headers: { "x-service-token": process.env.SERVICE_TOKEN }, signal: AbortSignal.timeout(10000) },
      );
      const memberResult = await memberResponse.json();
      if (!memberResponse.ok) throw new HttpError(502, "Could not reload the membership after payment verification.");
      await client.query("COMMIT");
      transactionOpen = false;
      return res.json({ ...paymentDto(payment), member: memberResult.member });
    }
    if (payment.method !== "Cash" || payment.status !== "Pending verification") {
      throw new HttpError(409, "This payment is not awaiting cash verification.");
    }

    let extensionResponse;
    try {
      extensionResponse = await fetch(
        `${membersServiceUrl}/internal/members/${payment.member_id}/extend`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-service-token": process.env.SERVICE_TOKEN,
          },
          body: JSON.stringify({
            paymentId: payment.id,
            planName: payment.plan_name,
            durationMonths: payment.duration_months,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
    } catch (error) {
      console.error("Could not reach the membership service during payment verification:", error.message);
      throw new HttpError(502, "Membership service is unavailable; the payment remains pending.");
    }
    const extensionResult = await extensionResponse.json();
    if (!extensionResponse.ok) {
      console.error("Membership activation failed during cash verification:", extensionResult.error || extensionResponse.status);
      throw new HttpError(extensionResponse.status === 404 ? 404 : 502, "Membership activation failed; the payment remains pending.");
    }

    const updatedResult = await client.query(
      `UPDATE billing.payments
       SET status = 'Paid', verified_at = NOW(), verified_by = $2
       WHERE id = $1
       RETURNING *`,
      [paymentId, req.admin.id],
    );
    await client.query("COMMIT");
    transactionOpen = false;
    await notifyAdmins(pool, {
      type: "payment",
      title: "Membership payment verified",
      body: `${extensionResult.member.name} paid ₹${Number(payment.amount).toLocaleString("en-IN")} in cash.`,
      data: { memberId: payment.member_id, paymentId: payment.id },
      sourceKey: `payment-paid:${payment.id}`,
    });
    return res.json({ ...paymentDto(updatedResult.rows[0]), member: extensionResult.member });
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.use(notFoundHandler);
app.use(errorHandler);

function paymentDto(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    amount: Number(row.amount),
    date: row.created_at,
    method: row.method,
    status: row.status,
    reference: row.reference,
    plan: row.plan_name,
    durationMonths: row.duration_months,
    verifiedAt: row.verified_at,
    verifiedBy: row.verified_by ? "Admin" : null,
    orderId: row.razorpay_order_id || null,
  };
}

function razorpayAuthorization(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

function validRazorpaySignature(details, secret) {
  const expected = createHmac("sha256", secret)
    .update(`${details.razorpay_order_id}|${details.razorpay_payment_id}`)
    .digest();
  const received = Buffer.from(details.razorpay_signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

const port = Number(process.env.PORT || 4104);
app.listen(port, "0.0.0.0", () => console.log(`Billing service listening on ${port}`));
