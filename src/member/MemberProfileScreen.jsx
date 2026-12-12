import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { API_BASE_URL } from "../api.js";
import { formatDate } from "../formatters.js";
import AuthenticatedImage from "../components/AuthenticatedImage.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const dateOptions = { day: "numeric", month: "long", year: "numeric" };

export default function MemberProfileScreen({ member, token, onSignOut }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const qrUrl = member.cardQrUrl ? `${API_BASE_URL}${member.cardQrUrl}` : null;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="YOUR ACCOUNT" title="Profile & membership card" subtitle="Keep your digital card ready when you visit the gym." />
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.brandMark}><Text style={styles.brandText}>FZ</Text></View>
          <View style={styles.cardHeaderCopy}><Text style={styles.brandName}>FITNESS ZONE</Text><Text style={styles.brandTagline}>fight for fitness</Text></View>
        </View>
        <Text style={styles.memberName}>{member.name}</Text>
        <Text style={styles.memberPlan}>{member.plan} member</Text>
        <View style={styles.cardDetails}>
          <View><Text style={styles.cardLabel}>MEMBER ID</Text><Text style={styles.cardValue}>{member.id.slice(0, 8).toUpperCase()}</Text></View>
          <View><Text style={styles.cardLabel}>VALID UNTIL</Text><Text style={styles.cardValue}>{formatDate(member.expires, dateOptions)}</Text></View>
        </View>
        {qrUrl
            ? <AuthenticatedImage uri={qrUrl} token={token} style={styles.qr} resizeMode="contain" accessibilityLabel="Membership access QR code" />
          : <View style={styles.qrPlaceholder}><Text style={styles.qrHint}>Card QR is unavailable.</Text></View>}
        <Text style={styles.qrHint}>Show this QR at the gym. It contains a member reference only, not your personal details.</Text>
      </View>

      <View style={styles.details}>
        <Text style={styles.sectionTitle}>Personal details</Text>
        <Detail label="Email" value={member.email} colors={colors} />
        <Detail label="Phone" value={member.phone} colors={colors} />
        <Detail label="Date of birth" value={member.dateOfBirth} colors={colors} />
        <Detail label="Height" value={member.heightCm ? `${member.heightCm} cm` : ""} colors={colors} />
        <Detail label="Weight" value={member.weightKg ? `${member.weightKg} kg` : ""} colors={colors} />
        <Detail label="Address" value={member.address} colors={colors} />
      </View>
      <View style={styles.details}>
        <Text style={styles.sectionTitle}>Emergency contact</Text>
        <Detail label="Name" value={member.emergencyContactName} colors={colors} />
        <Detail label="Phone" value={member.emergencyContactPhone} colors={colors} />
      </View>
      <Pressable onPress={onSignOut} style={styles.signOut} accessibilityRole="button"><Text style={styles.signOutText}>Sign out</Text></Pressable>
    </ScrollView>
  );
}

function Detail({ label, value, colors }) {
  return (
    <View style={makeStyles(colors).detailRow}>
      <Text style={makeStyles(colors).detailLabel}>{label}</Text>
      <Text style={makeStyles(colors).detailValue}>{value || "Not provided"}</Text>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 28 },
    card: { alignItems: "center", padding: 17, borderRadius: 16, backgroundColor: colors.darkSurface },
    cardHeader: { width: "100%", flexDirection: "row", alignItems: "center" },
    brandMark: { width: 35, height: 35, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.accent },
    brandText: { color: colors.darkSurface, fontSize: 12, fontWeight: "800" },
    cardHeaderCopy: { marginLeft: 9 },
    brandName: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
    brandTagline: { color: "#b7aaa3", fontSize: 8, marginTop: 2 },
    memberName: { alignSelf: "flex-start", color: "#fff", fontSize: 19, fontWeight: "700", marginTop: 18 },
    memberPlan: { alignSelf: "flex-start", color: colors.accent, fontSize: 10, marginTop: 3 },
    cardDetails: { width: "100%", flexDirection: "row", justifyContent: "space-between", marginTop: 15 },
    cardLabel: { color: "#9b8e87", fontSize: 7, fontWeight: "700", letterSpacing: 0.6 },
    cardValue: { color: "#fff", fontSize: 9, fontWeight: "600", marginTop: 4 },
    qr: { width: 154, height: 154, padding: 7, marginTop: 16, borderRadius: 9, backgroundColor: "#fff" },
    qrPlaceholder: { width: 154, height: 154, alignItems: "center", justifyContent: "center", marginTop: 16, borderRadius: 9, backgroundColor: "#fff" },
    qrHint: { color: "#b7aaa3", fontSize: 8, lineHeight: 12, textAlign: "center", marginTop: 9 },
    details: { padding: 13, marginTop: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    sectionTitle: { color: colors.ink, fontSize: 12, fontWeight: "700", marginBottom: 7 },
    detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 6 },
    detailLabel: { color: colors.muted, fontSize: 9 },
    detailValue: { flex: 1, color: colors.ink, fontSize: 9, textAlign: "right" },
    signOut: { minHeight: 42, alignItems: "center", justifyContent: "center", marginTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 9 },
    signOutText: { color: colors.danger, fontSize: 10, fontWeight: "700" },
  });
}
