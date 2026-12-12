import React, { useState } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { localDateKey } from "../data.js";
import { formatDate, getMemberStatus } from "../formatters.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const dateOptions = { day: "numeric", month: "short", year: "numeric" };

export default function MemberScannerScreen({ members, attendance, onBack, onCheckin, onCheckOut }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [member, setMember] = useState(null);
  const [scanError, setScanError] = useState("");
  const [saving, setSaving] = useState(false);

  const today = localDateKey(new Date());
  const todayVisit = member && attendance.find((entry) => entry.memberId === member.id && entry.date === today);
  const canCheckIn = member && !todayVisit && !["Expired", "Suspended"].includes(getMemberStatus(member));

  function handleBarcodeScanned({ data }) {
    if (!scanning) return;
    setScanning(false);
    const memberId = parseMemberQr(data);
    const scannedMember = memberId && members.find((item) => item.id.toLowerCase() === memberId);
    if (!scannedMember) {
      setScanError(memberId ? "No member account matches this QR code." : "This is not a Fitness Zone member QR code.");
      return;
    }
    setScanError("");
    setMember(scannedMember);
  }

  function scanAgain() {
    setMember(null);
    setScanError("");
    setScanning(true);
  }

  async function checkIn() {
    if (!member || saving) return;
    setSaving(true);
    try {
      await onCheckin(member);
    } finally {
      setSaving(false);
    }
  }

  async function checkOut() {
    if (!todayVisit || saving) return;
    setSaving(true);
    try {
      await onCheckOut(todayVisit);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="FRONT DESK" title="Scan member QR" subtitle="Scan a Fitness Zone membership card to view details or record attendance." />
      {!member && !scanError && (
        <View style={styles.cameraFrame}>
          {!permission
            ? <Text style={styles.cameraMessage}>Checking camera permission…</Text>
            : permission.granted
              ? <>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={scanning ? handleBarcodeScanned : undefined}
                />
                <View pointerEvents="none" style={styles.scanFrame}><View style={styles.scanCorner} /></View>
              </>
              : <View style={styles.permissionMessage}>
                <Text style={styles.cameraMessage}>Camera permission is needed to scan member cards.</Text>
                <Pressable onPress={requestPermission} style={styles.primaryButton} accessibilityRole="button">
                  <Text style={styles.primaryText}>Allow camera</Text>
                </Pressable>
              </View>}
        </View>
      )}
      {member && (
        <View style={styles.memberCard}>
          <View style={styles.memberHeading}>
            <View style={styles.memberAvatar}><Text style={styles.avatarText}>{member.name.slice(0, 1).toUpperCase()}</Text></View>
            <View style={styles.memberHeadingCopy}>
              <Text style={styles.memberName}>{member.name}</Text>
              <Text style={styles.memberPlan}>{member.plan} membership</Text>
            </View>
            <Text style={[styles.status, styles[`status${getMemberStatus(member)}`]]}>{getMemberStatus(member)}</Text>
          </View>
          <View style={styles.details}>
            <Detail label="Email" value={member.email} />
            <Detail label="Phone" value={member.phone} />
            <Detail label="Expires" value={formatDate(member.expires, dateOptions)} />
          </View>
          {todayVisit && !todayVisit.checkoutTime
            ? <Pressable onPress={checkOut} disabled={saving} style={[styles.primaryButton, saving && styles.disabled]} accessibilityRole="button">
              <Text style={styles.primaryText}>{saving ? "Recording…" : "Check out"}</Text>
            </Pressable>
            : todayVisit
              ? <Text style={styles.visitMessage}>This member has already checked in and out today.</Text>
              : canCheckIn
                ? <Pressable onPress={checkIn} disabled={saving} style={[styles.primaryButton, saving && styles.disabled]} accessibilityRole="button">
                  <Text style={styles.primaryText}>{saving ? "Recording…" : "Check in"}</Text>
                </Pressable>
                : <Text style={styles.visitMessage}>This membership is not eligible for check-in.</Text>}
          <Pressable onPress={scanAgain} style={styles.secondaryButton} accessibilityRole="button">
            <Text style={styles.secondaryText}>Scan another member</Text>
          </Pressable>
        </View>
      )}
      {!!scanError && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{scanError}</Text>
          <Pressable onPress={scanAgain} style={styles.primaryButton} accessibilityRole="button">
            <Text style={styles.primaryText}>Try scanning again</Text>
          </Pressable>
        </View>
      )}
      <Pressable onPress={onBack} style={styles.backButton} accessibilityRole="button">
        <Text style={styles.backText}>Back to attendance</Text>
      </Pressable>
    </ScrollView>
  );
}

function parseMemberQr(value) {
  const prefix = "fitness-zone:member:";
  if (typeof value !== "string" || !value.startsWith(prefix)) return null;
  const memberId = value.slice(prefix.length);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId)
    ? memberId.toLowerCase()
    : null;
}

function Detail({ label, value }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || "Not provided"}</Text>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 26 },
    cameraFrame: { height: 310, overflow: "hidden", alignItems: "center", justifyContent: "center", borderRadius: 15, backgroundColor: colors.darkSurface },
    cameraMessage: { color: "#fff", fontSize: 11, lineHeight: 17, textAlign: "center", paddingHorizontal: 24 },
    permissionMessage: { alignItems: "center", gap: 14 },
    scanFrame: { position: "absolute", width: 205, height: 205, borderWidth: 2, borderColor: colors.accent, borderRadius: 16 },
    scanCorner: { position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRightWidth: 4, borderBottomWidth: 4, borderColor: colors.accent, borderBottomRightRadius: 13 },
    memberCard: { padding: 15, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
    memberHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
    memberAvatar: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.accentSoft },
    avatarText: { color: colors.accentStrong, fontSize: 17, fontWeight: "800" },
    memberHeadingCopy: { flex: 1 },
    memberName: { color: colors.ink, fontSize: 15, fontWeight: "700" },
    memberPlan: { color: colors.muted, fontSize: 10, marginTop: 3 },
    status: { overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.successSoft, color: colors.success, fontSize: 8, fontWeight: "700" },
    statusExpired: { backgroundColor: colors.dangerSoft, color: colors.danger },
    statusSuspended: { backgroundColor: colors.warningSoft, color: colors.warning },
    statusExpiring: { backgroundColor: colors.warningSoft, color: colors.warning },
    details: { marginVertical: 13, paddingTop: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
    detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 6 },
    detailLabel: { color: colors.muted, fontSize: 10 },
    detailValue: { flex: 1, color: colors.ink, fontSize: 10, textAlign: "right" },
    primaryButton: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, borderRadius: 9, backgroundColor: colors.accent },
    primaryText: { color: colors.darkSurface, fontSize: 11, fontWeight: "700" },
    secondaryButton: { minHeight: 40, alignItems: "center", justifyContent: "center", marginTop: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 9 },
    secondaryText: { color: colors.ink, fontSize: 10, fontWeight: "600" },
    visitMessage: { color: colors.muted, fontSize: 10, lineHeight: 15, textAlign: "center", paddingVertical: 12 },
    errorCard: { alignItems: "center", gap: 12, padding: 16, borderRadius: 12, backgroundColor: colors.dangerSoft },
    errorText: { color: colors.danger, fontSize: 11, textAlign: "center" },
    disabled: { opacity: 0.6 },
    backButton: { alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 12 },
    backText: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  });
}
