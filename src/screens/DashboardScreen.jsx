import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { localDateKey } from "../data.js";
import { formatCurrency, formatDate, getMemberStatus } from "../formatters.js";
import BottomNotice from "../components/BottomNotice.jsx";
import MemberRow from "../components/MemberRow.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import SectionCard from "../components/SectionCard.jsx";
import StatCard from "../components/StatCard.jsx";
import { useAppTheme } from "../theme.js";

export default function DashboardScreen({ members, attendance, payments, notifications = [], onReadNotification, onNavigate }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const activeCount = members.filter((member) => !["Expired", "Suspended"].includes(getMemberStatus(member))).length;
  const todayCount = attendance.filter((entry) => entry.date === localDateKey(new Date())).length;
  const expiringCount = members.filter((member) => {
    const remaining = Math.ceil((member.expires - new Date()) / 86400000);
    return remaining >= 0 && remaining <= 30;
  }).length;
  const recentMembers = [...members].sort((a, b) => b.joined - a.joined).slice(0, 4);
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = localDateKey(date);
    return {
      label: new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date),
      count: attendance.filter((entry) => entry.date === key).length,
    };
  });
  const maxAttendance = Math.max(1, ...weekDays.map((day) => day.count));
  const now = new Date();
  const revenue = payments.filter((payment) => payment.status === "Paid"
    && payment.date.getMonth() === now.getMonth()
    && payment.date.getFullYear() === now.getFullYear())
    .reduce((total, payment) => total + payment.amount, 0);
  const unreadNotifications = notifications.filter((item) => !item.readAt).length;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow={formatDate(now, { weekday: "long", day: "numeric", month: "long" })} title="Good morning" subtitle="Here’s what’s happening at your gym today." />
      <View style={styles.statsGrid}>
        <StatCard label="Active members" value={activeCount} note="Across all plans" icon="♧" expandable />
        <StatCard label="Today's check-ins" value={todayCount} note="Visits recorded today" icon="◷" tone="blue" expandable />
        <StatCard label="Renewals soon" value={expiringCount} note="Within 30 days" icon="↻" tone="peach" expandable />
        <StatCard label="Collected this month" value={formatCurrency(revenue)} note="Paid transactions" icon="₹" tone="lilac" expandable />
      </View>
      <SectionCard title="Activity notifications" action={`${unreadNotifications} UNREAD`}>
        {notifications.slice(0, 8).map((notification) => (
          <View key={notification.id} style={[styles.notificationRow, !notification.readAt && styles.unreadNotification]}>
            <View style={styles.notificationCopy}>
              <Text style={styles.notificationTitle}>{notification.title}</Text>
              <Text style={styles.notificationBody}>{notification.body}</Text>
              <Text style={styles.notificationDate}>{formatDate(new Date(notification.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
            </View>
            {!notification.readAt && (
              <Pressable onPress={() => onReadNotification(notification.id)} accessibilityRole="button">
                <Text style={styles.readAction}>Mark read</Text>
              </Pressable>
            )}
          </View>
        ))}
        {!notifications.length && <Text style={styles.noNotifications}>Payment and attendance alerts will appear here.</Text>}
      </SectionCard>
      <SectionCard title="Weekly attendance" action="LAST 7 DAYS">
        <View style={styles.chart}>
          {weekDays.map((day, index) => (
            <View style={styles.chartColumn} key={`${day.label}-${index}`}>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, index === weekDays.length - 1 && styles.todayBar, { height: `${Math.max(8, (day.count / maxAttendance) * 100)}%` }]} />
              </View>
              <Text style={styles.chartLabel}>{day.label}</Text>
            </View>
          ))}
        </View>
      </SectionCard>
      <SectionCard title="Recently joined" action={`${members.length} MEMBERS`}>
        {recentMembers.map((member) => <MemberRow member={member} compact key={member.id} />)}
        <Pressable onPress={() => onNavigate("members")} style={styles.linkButton} accessibilityRole="button">
          <Text style={styles.linkText}>View all members  ›</Text>
        </Pressable>
      </SectionCard>
      <View style={styles.quickLinks}>
        <Pressable onPress={() => onNavigate("plans")} style={styles.quickLink}>
          <Text style={styles.quickIcon}>▤</Text><Text style={styles.quickTitle}>Membership plans</Text><Text style={styles.quickHint}>View prices and members</Text>
        </Pressable>
        <Pressable onPress={() => onNavigate("payments")} style={styles.quickLink}>
          <Text style={styles.quickIcon}>₹</Text><Text style={styles.quickTitle}>Payments</Text><Text style={styles.quickHint}>Review transactions</Text>
        </Pressable>
      </View>
      <BottomNotice title="Demo dashboard.">Sample values only; no live gym data is connected yet.</BottomNotice>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  content: { padding: 18, paddingBottom: 24 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  chart: { height: 128, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", paddingTop: 8 },
  chartColumn: { flex: 1, alignItems: "center", gap: 7, height: "100%", justifyContent: "flex-end" },
  barTrack: { width: 23, height: 100, borderRadius: 6, overflow: "hidden", justifyContent: "flex-end", backgroundColor: colors.surfaceAlt },
  barFill: { width: "100%", borderRadius: 6, backgroundColor: colors.accentSoft },
  todayBar: { backgroundColor: colors.accent },
  chartLabel: { color: colors.subtle, fontSize: 10 },
  linkButton: { paddingTop: 12, alignItems: "center" },
  linkText: { color: colors.accentStrong, fontSize: 11, fontWeight: "700" },
  notificationRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  unreadNotification: { backgroundColor: colors.surfaceAlt },
  notificationCopy: { flex: 1 },
  notificationTitle: { color: colors.ink, fontSize: 10, fontWeight: "700" },
  notificationBody: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 3 },
  notificationDate: { color: colors.subtle, fontSize: 8, marginTop: 4 },
  readAction: { color: colors.accentStrong, fontSize: 9, fontWeight: "700" },
  noNotifications: { color: colors.muted, fontSize: 10, paddingVertical: 7 },
  quickLinks: { flexDirection: "row", gap: 10, marginBottom: 14 },
  quickLink: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  quickIcon: { color: colors.accentStrong, fontSize: 17, fontWeight: "700" },
  quickTitle: { color: colors.ink, fontSize: 11, fontWeight: "700", marginTop: 8 },
  quickHint: { color: colors.muted, fontSize: 9, marginTop: 4 },
  });
}
