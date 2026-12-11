import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function ScreenTitle({ eyebrow, title, subtitle }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.container}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  container: { marginBottom: 19 },
  eyebrow: { color: colors.accentStrong, fontSize: 9, fontWeight: "700", letterSpacing: 1.5, marginBottom: 6 },
  title: { color: colors.ink, fontSize: 25, fontWeight: "700", letterSpacing: -0.7 },
  subtitle: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  });
}
