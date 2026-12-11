import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { apiRequest } from "../api.js";
import { formatDate } from "../formatters.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

export default function MemberCommunityScreen({ token, onError, onNotice }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [mode, setMode] = useState("inbox");
  const [announcements, setAnnouncements] = useState([]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      if (mode === "inbox") {
        setAnnouncements(await apiRequest("/api/member/announcements", token));
      } else {
        const rows = await apiRequest("/api/member/chat", token);
        setMessages(rows);
        const latestMine = rows.filter((item) => item.isMine).at(-1);
        if (latestMine) {
          const nextAllowed = new Date(latestMine.sentAt).getTime() + 10 * 60 * 1000;
          setCooldown(Math.max(0, Math.ceil((nextAllowed - Date.now()) / 1000)));
        }
      }
    } catch (requestError) {
      onError(requestError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    if (mode !== "chat") return undefined;
    const timer = setInterval(() => { void refresh(); }, 30000);
    return () => clearInterval(timer);
  }, [mode, token]);

  useEffect(() => {
    if (!cooldown) return undefined;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]);

  async function sendMessage() {
    if (!draft.trim() || sending || cooldown > 0) return;
    setSending(true);
    setError("");
    try {
      const sent = await apiRequest("/api/member/chat", token, {
        method: "POST",
        body: { body: draft.trim() },
      });
      setMessages((current) => [...current, sent]);
      setDraft("");
      setCooldown(600);
      onNotice("Message sent. The group chat has a 10-minute sending cooldown.");
      scrollRef.current?.scrollToEnd({ animated: true });
    } catch (requestError) {
      if (requestError.status === 429) {
        setCooldown(requestError.retryAfterSeconds || 600);
        setError(requestError.message);
      } else {
        onError(requestError);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenTitle eyebrow="GYM COMMUNITY" title="Community" subtitle="Official updates and member conversation are kept separate." />
        <View style={styles.switcher}>
          <Pressable onPress={() => setMode("inbox")} style={[styles.switchButton, mode === "inbox" && styles.selected]} accessibilityRole="tab" accessibilityState={{ selected: mode === "inbox" }}>
            <Text style={[styles.switchText, mode === "inbox" && styles.selectedText]}>Announcement inbox</Text>
          </Pressable>
          <Pressable onPress={() => setMode("chat")} style={[styles.switchButton, mode === "chat" && styles.selected]} accessibilityRole="tab" accessibilityState={{ selected: mode === "chat" }}>
            <Text style={[styles.switchText, mode === "chat" && styles.selectedText]}>Member chat</Text>
          </Pressable>
        </View>

        {mode === "inbox"
          ? <>
            <View style={styles.readOnlyNote}><Text style={styles.readOnlyText}>Announcements are posted by the gym. Members cannot reply in this inbox.</Text></View>
            {announcements.map((item) => (
              <View key={item.id} style={styles.announcement}>
                <Text style={styles.announcementTitle}>{item.title}</Text>
                <Text style={styles.announcementBody}>{item.body}</Text>
                <Text style={styles.meta}>{formatDate(new Date(item.createdAt), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</Text>
              </View>
            ))}
            {!loading && !announcements.length && <Text style={styles.empty}>No announcements yet.</Text>}
          </>
          : <>
            <View style={styles.readOnlyNote}><Text style={styles.readOnlyText}>Members can post once every 10 minutes. Please keep the conversation respectful.</Text></View>
            <ScrollView
              ref={scrollRef}
              style={styles.chatList}
              contentContainerStyle={styles.chatListContent}
              nestedScrollEnabled
            >
              {messages.map((item) => (
                <View key={item.id} style={[styles.message, item.isMine && styles.myMessage]}>
                  <Text style={styles.sender}>{item.isMine ? "You" : item.memberName}</Text>
                  <Text style={styles.messageBody}>{item.body}</Text>
                  <Text style={styles.meta}>{formatDate(new Date(item.sentAt), { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}</Text>
                </View>
              ))}
              {!loading && !messages.length && <Text style={styles.empty}>Start the gym's member conversation.</Text>}
            </ScrollView>
            <TextInput value={draft} onChangeText={setDraft} style={styles.input} placeholder="Write a message (max 500 characters)" placeholderTextColor={colors.placeholder} multiline maxLength={500} accessibilityLabel="Group chat message" />
            {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
            <Pressable onPress={sendMessage} disabled={!draft.trim() || sending || cooldown > 0} style={[styles.sendButton, (!draft.trim() || sending || cooldown > 0) && styles.disabled]} accessibilityRole="button">
              <Text style={styles.sendText}>{cooldown > 0 ? `Available in ${formatCooldown(cooldown)}` : sending ? "Sending..." : "Send message"}</Text>
            </Pressable>
          </>}

        <Pressable onPress={() => void refresh()} style={styles.refreshButton} accessibilityRole="button">
          <Text style={styles.refreshText}>{loading ? "Refreshing..." : "Refresh"}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function formatCooldown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1 },
    content: { padding: 18, paddingBottom: 28 },
    switcher: { flexDirection: "row", padding: 4, borderRadius: 10, backgroundColor: colors.surfaceAlt, marginBottom: 12 },
    switchButton: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: 8 },
    selected: { backgroundColor: colors.darkSurface },
    switchText: { color: colors.muted, fontSize: 9, fontWeight: "600" },
    selectedText: { color: "#fff" },
    readOnlyNote: { padding: 10, borderRadius: 9, backgroundColor: colors.infoSoft, marginBottom: 11 },
    readOnlyText: { color: colors.info, fontSize: 9, lineHeight: 14 },
    announcement: { padding: 13, marginBottom: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 11, backgroundColor: colors.surface },
    announcementTitle: { color: colors.ink, fontSize: 11, fontWeight: "700" },
    announcementBody: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 6 },
    meta: { color: colors.subtle, fontSize: 8, marginTop: 7 },
    chatList: { minHeight: 180, maxHeight: 360, borderWidth: 1, borderColor: colors.line, borderRadius: 11, backgroundColor: colors.surface },
    chatListContent: { padding: 8 },
    message: { alignSelf: "flex-start", maxWidth: "86%", padding: 9, marginBottom: 7, borderRadius: 10, backgroundColor: colors.surfaceAlt },
    myMessage: { alignSelf: "flex-end", backgroundColor: colors.accentSoft },
    sender: { color: colors.accentStrong, fontSize: 8, fontWeight: "700" },
    messageBody: { color: colors.ink, fontSize: 10, lineHeight: 15, marginTop: 3 },
    input: { minHeight: 54, maxHeight: 100, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 10, color: colors.ink, fontSize: 10, backgroundColor: colors.surface, marginTop: 10 },
    error: { color: colors.danger, fontSize: 9, marginTop: 6 },
    sendButton: { minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.accent, marginTop: 8 },
    sendText: { color: colors.darkSurface, fontSize: 10, fontWeight: "700" },
    disabled: { opacity: 0.55 },
    refreshButton: { minHeight: 38, alignItems: "center", justifyContent: "center", marginTop: 10 },
    refreshText: { color: colors.accentStrong, fontSize: 10, fontWeight: "600" },
    empty: { color: colors.muted, fontSize: 10, textAlign: "center", paddingVertical: 18 },
  });
}
