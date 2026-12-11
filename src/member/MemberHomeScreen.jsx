import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatDate, getMemberStatus } from "../formatters.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const dateOptions = { day: "numeric", month: "short", year: "numeric" };

export default function MemberHomeScreen({ member, visits, notifications, onNavigate, onReadNotification }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const status = getMemberStatus(member);
  const unread = notifications.filter((item) => !item.readAt);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="FIGHT FOR FITNESS" title={`Welcome, ${member.name.split(" ")[0]}`} subtitle="Your training, membership, and gym updates in one place." />
      <View style={styles.membershipCard}>
        <Text style={styles.cardEyebrow}>MEMBERSHIP</Text>
        <Text style={styles.plan}>{member.plan}</Text>
        <View style={styles.row}>
          <Text style={styles.cardLabel}>Status</Text>
          <Text style={[styles.status, status === "Active" || status === "Expiring" ? styles.active : styles.inactive]}>{status}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.cardLabel}>Valid until</Text>
          <Text style={styles.cardValue}>{formatDate(member.expires, dateOptions)}</Text>
        </View>
        <Pressable onPress={() => onNavigate("payments")} style={styles.payButton} accessibilityRole="button">
          <Text style={styles.payText}>{status === "Expired" ? "Renew membership" : "View payment options"}</Text>
        </Pressable>
      </View>

      <View style={styles.quickLinks}>
        <QuickLink title="Digital card" detail="Show your membership QR" onPress={() => onNavigate("profile")} colors={colors} />
        <QuickLink title="Daily movement" detail="Steps, meals, and calorie log" onPress={() => onNavigate("wellness")} colors={colors} />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.count}>{unread.length} unread</Text>
      </View>
      {notifications.length
        ? notifications.slice(0, 4).map((item) => (
          <Pressable key={item.id} onPress={() => !item.readAt && onReadNotification(item.id)} style={[styles.notice, !item.readAt && styles.unreadNotice]} accessibilityRole="button">
            <Text style={styles.noticeTitle}>{item.title}</Text>
            <Text style={styles.noticeBody}>{item.body}</Text>
            <Text style={styles.noticeDate}>{formatDate(new Date(item.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
          </Pressable>
        ))
        : <Text style={styles.empty}>Payment reminders and check-in updates will appear here.</Text>}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent visits</Text>
        <Pressable onPress={() => onNavigate("community")} accessibilityRole="button"><Text style={styles.link}>Gym updates</Text></Pressable>
      </View>
      {visits.slice(0, 4).map((visit) => (
        <View key={visit.id} style={styles.visit}>
          <Text style={styles.visitDate}>{formatDate(dateFromKey(visit.date), dateOptions)}</Text>
          <Text style={styles.visitTime}>
            IN {timeLabel(visit.checkedInAt)} · OUT {visit.checkedOutAt ? timeLabel(visit.checkedOutAt) : "—"}
          </Text>
        </View>
      ))}
      {!visits.length && <Text style={styles.empty}>Your gym visits will show here.</Text>}
    </ScrollView>
  );
}

function QuickLink({ title, detail, onPress, colors }) {
  const styles = makeStyles(colors);
  return (
    <Pressable onPress={onPress} style={styles.quickLink} accessibilityRole="button">
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickDetail}>{detail}</Text>
    </Pressable>
  );
}

function dateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function timeLabel(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 28 },
    membershipCard: { padding: 17, borderRadius: 16, backgroundColor: colors.darkSurface },
    cardEyebrow: { color: colors.accent, fontSize: 9, fontWeight: "700", letterSpacing: 1.2 },
    plan: { color: "#fff", fontSize: 22, fontWeight: "700", marginTop: 6, marginBottom: 10 },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
    cardLabel: { color: "#c5bbb5", fontSize: 10 },
    cardValue: { color: "#fff", fontSize: 10, fontWeight: "600" },
    status: { fontSize: 10, fontWeight: "700" },
    active: { color: "#a9d392" },
    inactive: { color: "#ff9a8f" },
    payButton: { height: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.accent, marginTop: 12 },
    payText: { color: colors.darkSurface, fontSize: 11, fontWeight: "700" },
    quickLinks: { flexDirection: "row", gap: 9, marginTop: 11 },
    quickLink: { flex: 1, minHeight: 73, justifyContent: "center", padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    quickTitle: { color: colors.ink, fontSize: 11, fontWeight: "700" },
    quickDetail: { color: colors.muted, fontSize: 9, lineHeight: 13, marginTop: 4 },
    sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 21, marginBottom: 8 },
    sectionTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
    count: { color: colors.subtle, fontSize: 9 },
    notice: { padding: 11, marginBottom: 7, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surface },
    unreadNotice: { borderColor: colors.accent },
    noticeTitle: { color: colors.ink, fontSize: 10, fontWeight: "700" },
    noticeBody: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 4 },
    noticeDate: { color: colors.subtle, fontSize: 8, marginTop: 6 },
    visit: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    visitDate: { color: colors.ink, fontSize: 10 },
    visitTime: { color: colors.muted, fontSize: 9, textAlign: "right" },
    empty: { color: colors.muted, fontSize: 10, paddingVertical: 12 },
    link: { color: colors.accentStrong, fontSize: 10, fontWeight: "600" },
  });
}
