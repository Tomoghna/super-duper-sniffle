import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { formatDate } from "../formatters.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const dateOptions = { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" };

export default function AnnouncementsScreen({ announcements, onPublish }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!title.trim() || !body.trim()) {
      setError("Enter both a title and announcement.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await onPublish({ title: title.trim(), body: body.trim() });
      if (saved) {
        setTitle("");
        setBody("");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="GYM COMMUNITY" title="Announcements" subtitle="Members can read these updates but cannot reply." />
      <View style={styles.composer}>
        <Text style={styles.sectionTitle}>Post an update</Text>
        <TextInput value={title} onChangeText={setTitle} style={styles.input} placeholder="Announcement title" placeholderTextColor={colors.placeholder} maxLength={100} accessibilityLabel="Announcement title" />
        <TextInput value={body} onChangeText={setBody} style={[styles.input, styles.bodyInput]} placeholder="Share gym news, schedule changes, or reminders" placeholderTextColor={colors.placeholder} multiline maxLength={2000} textAlignVertical="top" accessibilityLabel="Announcement text" />
        {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        <Pressable onPress={submit} disabled={saving} style={[styles.button, saving && styles.disabled]} accessibilityRole="button">
          <Text style={styles.buttonText}>{saving ? "Publishing..." : "Publish announcement"}</Text>
        </Pressable>
      </View>
      <Text style={styles.listTitle}>Recent announcements</Text>
      {announcements.length
        ? announcements.map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
            <Text style={styles.meta}>{formatDate(new Date(item.createdAt), dateOptions)} · {item.author}</Text>
          </View>
        ))
        : <Text style={styles.empty}>No announcements have been published yet.</Text>}
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 28 },
    composer: { padding: 14, marginBottom: 20, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.surface },
    sectionTitle: { color: colors.ink, fontSize: 13, fontWeight: "700", marginBottom: 10 },
    input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, color: colors.ink, fontSize: 11, backgroundColor: colors.surfaceAlt, marginTop: 8 },
    bodyInput: { minHeight: 95, paddingTop: 10 },
    error: { color: colors.danger, fontSize: 10, marginTop: 8 },
    button: { minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.accent, marginTop: 10 },
    buttonText: { color: colors.darkSurface, fontSize: 11, fontWeight: "700" },
    disabled: { opacity: 0.6 },
    listTitle: { color: colors.ink, fontSize: 13, fontWeight: "700", marginBottom: 8 },
    card: { padding: 13, marginBottom: 9, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    title: { color: colors.ink, fontSize: 12, fontWeight: "700" },
    body: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 7 },
    meta: { color: colors.subtle, fontSize: 9, marginTop: 10 },
    empty: { color: colors.muted, fontSize: 11, textAlign: "center", paddingVertical: 24 },
  });
}
