import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function StatCard({ label, value, note, icon, tone = "green", expandable = false }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [expanded, setExpanded] = useState(false);
  const tones = {
    green: colors.successSoft,
    blue: colors.infoSoft,
    peach: colors.accentSoft,
    lilac: colors.surfaceAlt,
  };
  return (
    <Pressable
      onPress={expandable ? () => setExpanded((current) => !current) : undefined}
      disabled={!expandable}
      accessibilityRole={expandable ? "button" : undefined}
      accessibilityState={expandable ? { expanded } : undefined}
      accessibilityHint={expandable ? "Tap to expand or collapse card text" : undefined}
      style={[styles.card, expanded && styles.expandedCard]}
    >
      <View style={styles.top}>
        <Text style={styles.label} numberOfLines={expanded ? undefined : 1}>{label}</Text>
        <View style={[styles.iconBox, { backgroundColor: tones[tone] || tones.green }]}><Text style={styles.icon}>{icon}</Text></View>
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.note} numberOfLines={expanded ? undefined : 1}>{note}</Text>
      {expandable && <Text style={styles.expandHint}>{expanded ? "Tap to collapse" : "Tap to expand"}</Text>}
    </Pressable>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  card: { flex: 1, minHeight: 112, padding: 13, borderRadius: 13, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  expandedCard: { minHeight: 144 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5 },
  label: { flex: 1, color: colors.muted, fontSize: 10, fontWeight: "500" },
  iconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  icon: { color: colors.accentStrong, fontSize: 14, fontWeight: "700" },
  value: { color: colors.ink, fontSize: 21, fontWeight: "700", letterSpacing: -0.5, marginTop: 9 },
  note: { color: colors.subtle, fontSize: 9, marginTop: 4 },
  expandHint: { color: colors.accentStrong, fontSize: 8, fontWeight: "600", marginTop: 8 },
  });
}
