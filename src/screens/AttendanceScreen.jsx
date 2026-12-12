import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { localDateKey } from "../data.js";
import BottomNotice from "../components/BottomNotice.jsx";
import MemberRow from "../components/MemberRow.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import SectionCard from "../components/SectionCard.jsx";
import StatCard from "../components/StatCard.jsx";
import { useAppTheme } from "../theme.js";

export default function AttendanceScreen({ members, attendance, onCheckin, onCheckOut, onScanMember }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const today = localDateKey(new Date());
  const todaysEntries = attendance.filter((entry) => entry.date === today).slice().reverse();
  const memberById = new Map(members.map((member) => [member.id, member]));
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="FRONT DESK" title="Attendance" subtitle="Record member check-ins and check-outs." />
      <View style={styles.stats}>
        <StatCard label="Today's check-ins" value={todaysEntries.length} note="Visits today" icon="◷" tone="blue" />
        <StatCard label="Device status" value="Offline" note="ESP32 not connected" icon="⌁" tone="peach" />
      </View>
      <View style={styles.actions}>
        <Pressable onPress={onScanMember} style={styles.scanButton} accessibilityRole="button">
          <Text style={styles.scanText}>▦  Scan member QR</Text>
        </Pressable>
        <Pressable onPress={onCheckin} style={styles.checkinButton} accessibilityRole="button">
          <Text style={styles.checkinGlyph}>＋</Text><Text style={styles.checkinText}>Manual check-in</Text>
        </Pressable>
      </View>
      <SectionCard title="Today's visits" action={`${todaysEntries.length} CHECK-INS`}>
        {todaysEntries.length ? todaysEntries.map((entry) => {
          const member = memberById.get(entry.memberId);
          if (!member) return null;
          return (
            <View style={styles.visitCard} key={`${entry.memberId}-${entry.date}`}>
              <View style={styles.visitMember}><MemberRow member={member} compact /></View>
              <View style={styles.visitDetails}>
                <View style={styles.timeGroup}>
                  <Text style={styles.timeLabel}>IN</Text>
                  <Text style={styles.timeValue} numberOfLines={1}>{entry.time}</Text>
                </View>
                <View style={styles.timeGroup}>
                  <Text style={styles.timeLabel}>OUT</Text>
                  <Text style={styles.timeValue} numberOfLines={1}>{entry.checkoutTime || "—"}</Text>
                </View>
                {entry.checkoutTime
                  ? <Text style={styles.checkedOut}>Checked out</Text>
                  : <Pressable onPress={() => onCheckOut(entry)} style={styles.checkOutButton} accessibilityRole="button" accessibilityLabel={`Check out ${member.name}`}>
                    <Text style={styles.checkOutText}>Check out</Text>
                  </Pressable>}
              </View>
            </View>
          );
        }) : <Text style={styles.empty}>No attendance records for today.</Text>}
      </SectionCard>
      <BottomNotice title="Fingerprint device is not connected.">ESP32 attendance events will appear here once the attendance service is configured.</BottomNotice>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  content: { padding: 18, paddingBottom: 26 },
  stats: { flexDirection: "row", gap: 10, marginBottom: 13 },
  actions: { flexDirection: "row", gap: 8, marginBottom: 14 },
  scanButton: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 7, borderRadius: 11, backgroundColor: colors.accent },
  scanText: { color: colors.darkSurface, fontSize: 10, fontWeight: "700" },
  checkinButton: { flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.darkSurface },
  checkinGlyph: { color: colors.accent, fontSize: 19, fontWeight: "500" },
  checkinText: { color: colors.darkText, fontSize: 12, fontWeight: "700" },
  visitCard: { paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  visitMember: { minWidth: 0 },
  visitDetails: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 8, paddingHorizontal: 2 },
  timeGroup: { minWidth: 49 },
  timeLabel: { color: colors.subtle, fontSize: 8, fontWeight: "700", letterSpacing: 0.6 },
  timeValue: { color: colors.ink, fontSize: 9, marginTop: 3 },
  checkOutButton: { minHeight: 30, justifyContent: "center", paddingHorizontal: 8, borderRadius: 7, backgroundColor: colors.accentSoft },
  checkOutText: { color: colors.accentStrong, fontSize: 8, fontWeight: "700" },
  checkedOut: { color: colors.success, fontSize: 8, fontWeight: "700" },
  empty: { color: colors.muted, textAlign: "center", paddingVertical: 20, fontSize: 11 },
  });
}
