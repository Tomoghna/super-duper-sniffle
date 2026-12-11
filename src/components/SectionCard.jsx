import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function SectionCard({ title, action, children }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {action ? <Text style={styles.action}>{action}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  card: { padding: 15, marginBottom: 14, borderRadius: 13, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  action: { color: colors.accentStrong, fontSize: 10, fontWeight: "700" },
  });
}
