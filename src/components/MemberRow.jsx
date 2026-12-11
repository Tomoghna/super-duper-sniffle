import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { formatDate, getMemberStatus } from "../formatters.js";
import { useApiSession } from "../api.js";
import { useAppTheme } from "../theme.js";

export default function MemberRow({ member, compact = false }) {
  const { colors } = useAppTheme();
  const { token } = useApiSession();
  const styles = makeStyles(colors);
  const status = getMemberStatus(member);
  const statusColors = {
    Active: { background: colors.successSoft, text: colors.success },
    Expiring: { background: colors.warningSoft, text: colors.warning },
    Expired: { background: colors.dangerSoft, text: colors.danger },
    Suspended: { background: colors.warningSoft, text: colors.warning },
  };
  const tone = statusColors[status];
  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        {member.passportPhotoUri
          ? <Image source={{ uri: member.passportPhotoUri, headers: token ? { Authorization: `Bearer ${token}` } : undefined }} style={styles.avatarImage} />
          : <Text style={styles.initials}>{member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</Text>}
      </View>
      <View style={styles.details}>
        <Text style={styles.name} numberOfLines={1}>{member.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>{compact ? member.plan : `${member.email} · ${(member.role || "member").toUpperCase()}`}</Text>
      </View>
      {!compact && (
        <View style={styles.trailing}>
          <View style={[styles.status, { backgroundColor: tone.background }]}><Text style={[styles.statusText, { color: tone.text }]}>{status}</Text></View>
          <Text style={styles.meta}>{formatDate(member.expires, { day: "numeric", month: "short" })}</Text>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  avatarImage: { width: "100%", height: "100%", borderRadius: 11 },
  initials: { color: colors.accentStrong, fontSize: 10, fontWeight: "700" },
  details: { flex: 1, minWidth: 0 },
  name: { color: colors.ink, fontSize: 11, fontWeight: "600" },
  meta: { color: colors.subtle, fontSize: 9, marginTop: 3 },
  trailing: { alignItems: "flex-end", gap: 4 },
  status: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 8, fontWeight: "700" },
  });
}
