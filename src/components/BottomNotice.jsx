import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function BottomNotice({ title, children }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.notice}>
      <Text style={styles.mark}>i</Text>
      <Text style={styles.text}><Text style={styles.title}>{title} </Text>{children}</Text>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, padding: 12, marginBottom: 16, borderRadius: 10, borderWidth: 1, borderColor: colors.noticeBorder, backgroundColor: colors.notice },
  mark: { width: 17, height: 17, borderRadius: 9, overflow: "hidden", backgroundColor: colors.accentSoft, color: colors.accentStrong, textAlign: "center", fontSize: 11, fontWeight: "700" },
  text: { flex: 1, color: colors.noticeText, fontSize: 10, lineHeight: 15 },
  title: { color: colors.noticeTitle, fontWeight: "700" },
  });
}
