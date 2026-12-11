import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function AppHeader({ onAddMember, onNotifications, notificationCount = 0, onToggleTheme, onLogout, isDark }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const iconProgress = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(iconProgress, {
      toValue: isDark ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [iconProgress, isDark]);

  const sunOpacity = iconProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const moonOpacity = iconProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const sunRotation = iconProgress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "70deg"] });
  const moonRotation = iconProgress.interpolate({ inputRange: [0, 1], outputRange: ["-35deg", "0deg"] });

  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <View>
          <Text style={styles.brandName}>fitness zone</Text>
          <Text style={styles.brandCaption}>fight for fitness</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={onNotifications}
          style={styles.notificationButton}
          accessibilityRole="button"
          accessibilityLabel={`Admin notifications, ${notificationCount} unread`}
        >
          <Text style={styles.notificationGlyph}>🔔</Text>
          {notificationCount > 0 && (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>{notificationCount > 9 ? "9+" : notificationCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable onPress={onLogout} style={styles.logoutButton} accessibilityRole="button" accessibilityLabel="Sign out">
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
        <Pressable onPress={onToggleTheme} style={styles.themeButton} accessibilityRole="button" accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}>
          <View style={styles.themeIcon} accessible={false}>
            <Animated.View style={[styles.sun, { opacity: sunOpacity, transform: [{ rotate: sunRotation }] }]}>
              <View style={[styles.sunRay, styles.rayTop]} />
              <View style={[styles.sunRay, styles.rayBottom]} />
              <View style={[styles.sunRay, styles.rayLeft]} />
              <View style={[styles.sunRay, styles.rayRight]} />
              <View style={[styles.sunRay, styles.rayTopLeft]} />
              <View style={[styles.sunRay, styles.rayTopRight]} />
              <View style={[styles.sunRay, styles.rayBottomLeft]} />
              <View style={[styles.sunRay, styles.rayBottomRight]} />
              <View style={styles.sunCore} />
            </Animated.View>
            <Animated.View style={[styles.moon, { opacity: moonOpacity, transform: [{ rotate: moonRotation }] }]}>
              <View style={styles.moonCutout} />
            </Animated.View>
          </View>
        </Pressable>
        <Pressable onPress={onAddMember} style={styles.addButton} accessibilityRole="button" accessibilityLabel="Add member">
          <Text style={styles.addGlyph}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  header: {
    height: 66,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  notificationButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 11, backgroundColor: colors.surfaceAlt },
  notificationGlyph: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  notificationBadge: { position: "absolute", top: -4, right: -5, minWidth: 15, height: 15, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, borderRadius: 8, backgroundColor: colors.danger },
  notificationBadgeText: { color: "#fff", fontSize: 7, fontWeight: "800" },
  brand: { flexDirection: "row", alignItems: "center" },
  brandName: { color: colors.ink, fontSize: 14, fontWeight: "800", letterSpacing: -0.5 },
  brandCaption: { color: colors.muted, fontSize: 9, letterSpacing: 1.3, marginTop: 2 },
  logoutButton: { minHeight: 34, justifyContent: "center", paddingHorizontal: 7 },
  logoutText: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  themeButton: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt },
  themeIcon: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  sun: { position: "absolute", width: 24, height: 24 },
  sunCore: { position: "absolute", left: 8, top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  sunRay: { position: "absolute", backgroundColor: colors.accentStrong, borderRadius: 2 },
  rayTop: { left: 11, top: 0, width: 2, height: 4 },
  rayBottom: { left: 11, bottom: 0, width: 2, height: 4 },
  rayLeft: { left: 0, top: 11, width: 4, height: 2 },
  rayRight: { right: 0, top: 11, width: 4, height: 2 },
  rayTopLeft: { left: 4, top: 3, width: 2, height: 4, transform: [{ rotate: "-45deg" }] },
  rayTopRight: { right: 4, top: 3, width: 2, height: 4, transform: [{ rotate: "45deg" }] },
  rayBottomLeft: { left: 4, bottom: 3, width: 2, height: 4, transform: [{ rotate: "45deg" }] },
  rayBottomRight: { right: 4, bottom: 3, width: 2, height: 4, transform: [{ rotate: "-45deg" }] },
  moon: { position: "absolute", left: 4, top: 4, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.accentStrong },
  moonCutout: { position: "absolute", top: -3, right: -4, width: 15, height: 15, borderRadius: 8, backgroundColor: colors.surfaceAlt },
  addButton: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  addGlyph: { color: colors.darkSurface, fontSize: 24, lineHeight: 28, fontWeight: "400" },
  });
}
