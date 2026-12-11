export const plans = [
  { name: "Monthly", price: 1800, duration: "1 month", description: "Full gym access, month to month" },
  { name: "Quarterly", price: 4800, duration: "3 months", description: "A little more commitment, a little less cost" },
  { name: "Annual", price: 16800, duration: "12 months", description: "Best value for your training routine" },
];

export const navItems = [
  { id: "dashboard", label: "Dashboard", icon: "grid" },
  { id: "members", label: "Members", icon: "users" },
  { id: "attendance", label: "Attendance", icon: "scan" },
  { id: "plans", label: "Membership plans", icon: "ticket" },
  { id: "payments", label: "Payments", icon: "wallet" },
];

export function dayOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

export function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const initialMembers = [
  { id: "m-1001", name: "Aarav Sharma", email: "aarav.sharma@email.com", phone: "+91 98765 43210", plan: "Annual", joined: dayOffset(-241), expires: dayOffset(112) },
  { id: "m-1002", name: "Ananya Iyer", email: "ananya.iyer@email.com", phone: "+91 98765 12340", plan: "Quarterly", joined: dayOffset(-83), expires: dayOffset(14) },
  { id: "m-1003", name: "Rohan Mehta", email: "rohan.mehta@email.com", phone: "+91 98123 45670", plan: "Monthly", joined: dayOffset(-31), expires: dayOffset(1) },
  { id: "m-1004", name: "Priya Nair", email: "priya.nair@email.com", phone: "+91 98234 56701", plan: "Annual", joined: dayOffset(-149), expires: dayOffset(219) },
  { id: "m-1005", name: "Kabir Joshi", email: "kabir.joshi@email.com", phone: "+91 98345 67012", plan: "Monthly", joined: dayOffset(-65), expires: dayOffset(-4) },
  { id: "m-1006", name: "Meera Kapoor", email: "meera.kapoor@email.com", phone: "+91 98456 70123", plan: "Quarterly", joined: dayOffset(-57), expires: dayOffset(47) },
  { id: "m-1007", name: "Dev Patel", email: "dev.patel@email.com", phone: "+91 98567 01234", plan: "Annual", joined: dayOffset(-320), expires: dayOffset(45) },
  { id: "m-1008", name: "Ishita Rao", email: "ishita.rao@email.com", phone: "+91 98670 12345", plan: "Monthly", joined: dayOffset(-29), expires: dayOffset(-1) },
  { id: "m-1009", name: "Arjun Das", email: "arjun.das@email.com", phone: "+91 98701 23456", plan: "Quarterly", joined: dayOffset(-24), expires: dayOffset(67) },
  { id: "m-1010", name: "Sana Khan", email: "sana.khan@email.com", phone: "+91 98812 34567", plan: "Annual", joined: dayOffset(-184), expires: dayOffset(181) },
];

export const initialAttendance = [
  { memberId: "m-1001", date: localDateKey(new Date()), time: "06:42 AM" },
  { memberId: "m-1004", date: localDateKey(new Date()), time: "07:15 AM" },
  { memberId: "m-1006", date: localDateKey(new Date()), time: "08:03 AM" },
  { memberId: "m-1009", date: localDateKey(new Date()), time: "08:26 AM" },
  { memberId: "m-1003", date: localDateKey(dayOffset(-1)), time: "06:54 AM" },
  { memberId: "m-1007", date: localDateKey(dayOffset(-1)), time: "07:33 AM" },
  { memberId: "m-1002", date: localDateKey(dayOffset(-2)), time: "08:11 AM" },
  { memberId: "m-1010", date: localDateKey(dayOffset(-2)), time: "05:47 PM" },
  { memberId: "m-1005", date: localDateKey(dayOffset(-3)), time: "06:20 AM" },
];

export const initialPayments = [
  { memberId: "m-1002", amount: 4800, date: dayOffset(0), method: "Cash", status: "Pending verification", reference: "CASH-24082", plan: "Quarterly" },
  { memberId: "m-1001", amount: 16800, date: dayOffset(-1), method: "UPI", status: "Paid", reference: "PAY-24081" },
  { memberId: "m-1002", amount: 4800, date: dayOffset(-2), method: "Card", status: "Paid", reference: "PAY-24080" },
  { memberId: "m-1003", amount: 1800, date: dayOffset(-2), method: "UPI", status: "Pending", reference: "PAY-24079" },
  { memberId: "m-1004", amount: 16800, date: dayOffset(-4), method: "Cash", status: "Paid", reference: "PAY-24078" },
  { memberId: "m-1006", amount: 4800, date: dayOffset(-5), method: "UPI", status: "Paid", reference: "PAY-24077" },
  { memberId: "m-1007", amount: 16800, date: dayOffset(-8), method: "Card", status: "Paid", reference: "PAY-24076" },
];
