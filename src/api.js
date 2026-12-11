import { createContext, useContext } from "react";

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");

export const ApiSessionContext = createContext({ token: null });

export function useApiSession() {
  return useContext(ApiSessionContext);
}

export async function apiRequest(path, token, options = {}) {
  if (!API_BASE_URL) {
    throw new Error("Set EXPO_PUBLIC_API_URL to the gym backend address before signing in.");
  }

  const headers = { Accept: "application/json", ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body = options.body;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body && typeof body === "object" && !isFormData) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body,
  });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;
  if (!response.ok) {
    const error = new Error(payload?.error || `Backend request failed (${response.status}).`);
    error.status = response.status;
    error.retryAfterSeconds = payload?.retryAfterSeconds;
    throw error;
  }
  return payload;
}

export function apiImageUrl(path) {
  return path ? `${API_BASE_URL}${path}` : null;
}

export function toClientMember(member) {
  return {
    ...member,
    joined: new Date(member.joined),
    expires: new Date(member.expires),
    suspendedAt: member.suspendedAt ? new Date(member.suspendedAt) : null,
    passportPhotoUri: apiImageUrl(member.passportPhotoUrl),
    aadhaarPhotoUri: apiImageUrl(member.aadhaarPhotoUrl),
  };
}

export function toClientAttendance(visit) {
  const timeFormatter = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });
  return {
    id: visit.id,
    memberId: visit.memberId,
    date: visit.date,
    time: timeFormatter.format(new Date(visit.checkedInAt)),
    checkoutTime: visit.checkedOutAt ? timeFormatter.format(new Date(visit.checkedOutAt)) : null,
  };
}

export function toClientPayment(payment) {
  return {
    ...payment,
    date: new Date(payment.date),
    verifiedAt: payment.verifiedAt ? new Date(payment.verifiedAt) : null,
  };
}

export function toPlanPayload(plan) {
  return {
    name: plan.name,
    price: Number(plan.price),
    durationMonths: Number(plan.durationMonths || Number.parseInt(plan.duration, 10)),
    description: plan.description || "",
  };
}
