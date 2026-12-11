import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

const tabs = [
  { id: "dashboard", label: "Home", icon: "⌂" },
  { id: "members", label: "Members", icon: "♧" },
  { id: "attendance", label: "Visits", icon: "◷" },
  { id: "plans", label: "Plans", icon: "▤" },
  { id: "payments", label: "Payments", icon: "₹" },
  { id: "announcements", label: "Inbox", icon: "▱" },
];

const memberTabs = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "payments", label: "Payments", icon: "₹" },
  { id: "community", label: "Community", icon: "▱" },
  { id: "wellness", label: "Wellness", icon: "◷" },
  { id: "profile", label: "Profile", icon: "♙" },
];

export default function BottomTabBar({ activeTab, onChange, memberMode = false }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const visibleTabs = memberMode ? memberTabs : tabs;
  return (
    <View style={styles.bar}>
      {visibleTabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <Pressable
            key={tab.id}
            style={styles.tab}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
          >
            <Text style={[styles.icon, active && styles.activeText]}>{tab.icon}</Text>
            <Text style={[styles.label, active && styles.activeText]}>{tab.label}</Text>
            {active && <View style={styles.activeMarker} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  bar: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: 4,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", height: 62, gap: 2 },
  icon: { color: colors.subtle, fontSize: 20, height: 24, fontWeight: "600" },
  label: { color: colors.subtle, fontSize: 9, fontWeight: "500" },
  activeText: { color: colors.accentStrong, fontWeight: "700" },
  activeMarker: { position: "absolute", bottom: 0, width: 22, height: 3, borderRadius: 3, backgroundColor: colors.accentStrong },
  });
}
