import React, { useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { formatDate, getMemberStatus } from "../formatters.js";
import { useApiSession } from "../api.js";
import { useAppTheme } from "../theme.js";
import ModalFrame from "./ModalFrame.jsx";
import SetMemberPasswordModal from "./SetMemberPasswordModal.jsx";

const dateOptions = { day: "numeric", month: "short", year: "numeric" };

export default function MemberDetailsModal({
  member,
  visits,
  onClose,
  onSuspend,
  onRestore,
  onSetPassword,
  canManageRoles,
  onSetRole,
  onDelete,
}) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [roleSaving, setRoleSaving] = useState(false);
  if (!member) return null;

  const status = getMemberStatus(member);
  const isSuspended = status === "Suspended";
  const canSuspend = status !== "Expired" && !isSuspended;

  function confirmSuspend() {
    Alert.alert(
      "Suspend membership?",
      "This member will not be eligible for check-ins. Their expiry date will continue counting down.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Suspend", style: "destructive", onPress: () => onSuspend(member.id) },
      ],
    );
  }

  function confirmRestore() {
    Alert.alert(
      "Restore membership?",
      "The original expiry date is unchanged. If it has passed, the membership will remain expired.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Restore", onPress: () => onRestore(member.id) },
      ],
    );
  }

  function confirmDelete() {
    Alert.alert(
      "Delete member account?",
      "This archives the account and prevents sign-in. Payment and attendance history will be retained.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete member", style: "destructive", onPress: () => onDelete(member.id) },
      ],
    );
  }

  async function changeRole(role) {
    if (role === member.role || roleSaving) return;
    setRoleSaving(true);
    try {
      await onSetRole(member.id, role);
    } finally {
      setRoleSaving(false);
    }
  }

  return (
    <ModalFrame visible onClose={onClose} eyebrow="MEMBER PROFILE" title={member.name}>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Membership status</Text>
        <View style={[styles.status, status === "Suspended" ? styles.suspendedStatus : status === "Expired" ? styles.expiredStatus : status === "Expiring" ? styles.expiringStatus : styles.activeStatus]}>
          <Text style={[styles.statusText, status === "Suspended" ? styles.suspendedStatusText : status === "Expired" ? styles.expiredStatusText : status === "Expiring" ? styles.expiringStatusText : styles.activeStatusText]}>{status}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Membership</Text>
        <Detail label="Account role" value={capitalize(member.role || "member")} />
        <Detail label="Plan" value={member.plan} />
        <Detail label="Joined" value={formatDate(member.joined, dateOptions)} />
        <Detail label="Expires" value={formatDate(member.expires, dateOptions)} />
        {isSuspended && <Detail label="Suspended since" value={formatDate(member.suspendedAt, dateOptions)} />}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact &amp; personal details</Text>
        <Detail label="Email" value={member.email} />
        <Detail label="Phone" value={member.phone} />
        <Detail label="Date of birth" value={member.dateOfBirth} />
        <Detail label="Height" value={member.heightCm ? `${member.heightCm} cm` : ""} />
        <Detail label="Weight" value={member.weightKg ? `${member.weightKg} kg` : ""} />
        <Detail label="Address" value={member.address} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Emergency contact</Text>
        <Detail label="Name" value={member.emergencyContactName} />
        <Detail label="Phone" value={member.emergencyContactPhone} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Photos &amp; documents</Text>
        <Photo label="Passport-size photo" uri={member.passportPhotoUri} />
        <Photo label="Aadhaar card photo" uri={member.aadhaarPhotoUri} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Check-in history</Text>
        {visits.length
          ? visits.map((visit, index) => (
            <View style={styles.visit} key={`${visit.date}-${visit.time}-${index}`}>
              <Text style={styles.visitDate}>{formatDate(dateFromKey(visit.date), dateOptions)}</Text>
              <View style={styles.visitTimes}>
                <Text style={styles.visitTime}>IN {visit.time}</Text>
                <Text style={styles.visitTime}>OUT {visit.checkoutTime || "—"}</Text>
              </View>
            </View>
          ))
          : <Text style={styles.empty}>No check-ins recorded.</Text>}
      </View>

      {isSuspended && (
        <Text style={styles.expiryNote}>Expiry continues to count down while this membership is suspended.</Text>
      )}
      <View style={styles.actions}>
        {canManageRoles && (
          <View style={styles.roleSection}>
            <Text style={styles.sectionTitle}>Assign account role</Text>
            <View style={styles.roleChoices}>
              {["admin", "trainer", "member"].map((role) => {
                const selected = (member.role || "member") === role;
                return (
                  <Pressable
                    key={role}
                    onPress={() => changeRole(role)}
                    disabled={roleSaving}
                    style={[styles.roleChoice, selected && styles.selectedRole, roleSaving && styles.disabled]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.roleText, selected && styles.selectedRoleText]}>{capitalize(role)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        <Pressable onPress={() => setPasswordModalVisible(true)} style={styles.passwordButton} accessibilityRole="button">
          <Text style={styles.passwordText}>Set/reset account password</Text>
        </Pressable>
        {canSuspend && (
          <Pressable onPress={confirmSuspend} style={styles.suspendButton} accessibilityRole="button">
            <Text style={styles.suspendText}>Suspend membership</Text>
          </Pressable>
        )}
        {isSuspended && (
          <Pressable onPress={confirmRestore} style={styles.restoreButton} accessibilityRole="button">
            <Text style={styles.restoreText}>Restore membership</Text>
          </Pressable>
        )}
        {canManageRoles && member.role === "member" && (
          <Pressable onPress={confirmDelete} style={styles.deleteButton} accessibilityRole="button">
            <Text style={styles.deleteText}>Delete member</Text>
          </Pressable>
        )}
        {canManageRoles && member.role !== "member" && (
          <Text style={styles.roleDeleteNote}>Change this account to Member before deleting it.</Text>
        )}
      </View>
      <SetMemberPasswordModal
        memberName={member.name}
        visible={passwordModalVisible}
        onClose={() => setPasswordModalVisible(false)}
        onSave={(password) => onSetPassword(member.id, password)}
      />
    </ModalFrame>
  );
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function Detail({ label, value }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || "Not provided"}</Text>
    </View>
  );
}

function Photo({ label, uri }) {
  const { colors } = useAppTheme();
  const { token } = useApiSession();
  const styles = makeStyles(colors);
  return (
    <View style={styles.photoRow}>
      <Text style={styles.photoLabel}>{label}</Text>
      {uri
        ? <Image source={{ uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined }} style={styles.photo} resizeMode="cover" accessibilityLabel={label} />
        : <Text style={styles.photoMissing}>Not provided</Text>}
    </View>
  );
}

function dateFromKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function makeStyles(colors) {
  return StyleSheet.create({
    section: { paddingTop: 14, marginTop: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
    sectionTitle: { color: colors.ink, fontSize: 12, fontWeight: "700", marginBottom: 8 },
    statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    statusLabel: { color: colors.muted, fontSize: 10 },
    status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
    statusText: { fontSize: 9, fontWeight: "700" },
    activeStatus: { backgroundColor: colors.successSoft },
    activeStatusText: { color: colors.success },
    expiringStatus: { backgroundColor: colors.warningSoft },
    expiringStatusText: { color: colors.warning },
    expiredStatus: { backgroundColor: colors.dangerSoft },
    expiredStatusText: { color: colors.danger },
    suspendedStatus: { backgroundColor: colors.warningSoft },
    suspendedStatusText: { color: colors.warning },
    detail: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingVertical: 5 },
    detailLabel: { flex: 0.8, color: colors.muted, fontSize: 10 },
    detailValue: { flex: 1.2, color: colors.ink, fontSize: 10, textAlign: "right" },
    photoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingVertical: 7 },
    photoLabel: { flex: 1, color: colors.muted, fontSize: 10 },
    photo: { width: 116, height: 78, borderRadius: 8, backgroundColor: colors.surfaceAlt },
    photoMissing: { color: colors.subtle, fontSize: 10 },
    visit: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    visitDate: { color: colors.ink, fontSize: 10 },
    visitTimes: { alignItems: "flex-end", gap: 3 },
    visitTime: { color: colors.muted, fontSize: 9 },
    empty: { color: colors.muted, fontSize: 10, paddingVertical: 5 },
    expiryNote: { color: colors.warning, fontSize: 9, lineHeight: 14, marginTop: 13 },
    actions: { gap: 8, marginTop: 16 },
    roleSection: { padding: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: colors.surfaceAlt },
    roleChoices: { flexDirection: "row", gap: 6, marginTop: 8 },
    roleChoice: { flex: 1, minHeight: 34, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 7, backgroundColor: colors.surface },
    selectedRole: { backgroundColor: colors.darkSurface, borderColor: colors.darkSurface },
    roleText: { color: colors.muted, fontSize: 9, fontWeight: "600" },
    selectedRoleText: { color: "#fff" },
    disabled: { opacity: 0.6 },
    suspendButton: { minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 9, backgroundColor: colors.dangerSoft },
    suspendText: { color: colors.danger, fontSize: 11, fontWeight: "700" },
    restoreButton: { minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 9, backgroundColor: colors.accent },
    restoreText: { color: colors.darkSurface, fontSize: 11, fontWeight: "700" },
    passwordButton: { minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 9, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt },
    passwordText: { color: colors.ink, fontSize: 11, fontWeight: "700" },
    deleteButton: { minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 9, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    deleteText: { color: colors.danger, fontSize: 11, fontWeight: "700" },
    roleDeleteNote: { color: colors.muted, fontSize: 9, lineHeight: 14, textAlign: "center" },
  });
}
