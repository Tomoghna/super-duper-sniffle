export function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date, options = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-IN", options).format(date);
}

export function getMemberStatus(member) {
  if (member.suspendedAt) return "Suspended";
  const remainingDays = Math.ceil((member.expires - new Date()) / 86400000);
  if (remainingDays < 0) return "Expired";
  if (remainingDays <= 7) return "Expiring";
  return "Active";
}
