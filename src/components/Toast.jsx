import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function Toast({ message }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  if (!message) return null;
  return (
    <View pointerEvents="none" style={styles.toast} accessibilityLiveRegion="polite">
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  toast: { position: "absolute", bottom: 76, alignSelf: "center", maxWidth: "90%", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 10, backgroundColor: colors.darkSurface, elevation: 5 },
  message: { color: "#fff", fontSize: 11, fontWeight: "600" },
  });
}
