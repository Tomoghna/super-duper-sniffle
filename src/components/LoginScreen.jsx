import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { API_BASE_URL } from "../api.js";
import { useAppTheme } from "../theme.js";

export default function LoginScreen({ onLogin }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError("");
    setSubmitting(true);
    try {
      await onLogin({ email: email.trim(), password });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>FITNESS ZONE</Text>
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.subtitle}>Use your admin, trainer, or member account to continue.</Text>
        <Text style={styles.backendAddress}>{API_BASE_URL || "Set EXPO_PUBLIC_API_URL to connect to the backend."}</Text>
        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholder="admin@example.com"
          placeholderTextColor={colors.placeholder}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Account email"
        />
        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Enter your password"
          placeholderTextColor={colors.placeholder}
          secureTextEntry
          autoCapitalize="none"
          accessibilityLabel="Account password"
        />
        <Text style={styles.error} accessibilityRole="alert">{error}</Text>
        <Pressable onPress={submit} disabled={submitting || !email || !password || !API_BASE_URL} style={[styles.button, (submitting || !email || !password || !API_BASE_URL) && styles.disabled]} accessibilityRole="button">
          <Text style={styles.buttonText}>{submitting ? "Signing in..." : "Sign in"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, justifyContent: "center", padding: 22, backgroundColor: colors.background },
    card: { width: "100%", maxWidth: 430, alignSelf: "center", padding: 22, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface },
    eyebrow: { color: colors.accentStrong, fontSize: 9, fontWeight: "700", letterSpacing: 1.4 },
    title: { color: colors.ink, fontSize: 23, fontWeight: "700", marginTop: 7 },
    subtitle: { color: colors.muted, fontSize: 11, marginTop: 5 },
    backendAddress: { color: colors.subtle, fontSize: 9, marginTop: 8 },
    label: { color: colors.muted, fontSize: 11, fontWeight: "600", marginTop: 16, marginBottom: 6 },
    input: { minHeight: 44, paddingHorizontal: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 8, color: colors.ink, backgroundColor: colors.surfaceAlt },
    error: { minHeight: 18, color: colors.danger, fontSize: 10, marginTop: 11 },
    button: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.accent },
    buttonText: { color: colors.darkSurface, fontSize: 12, fontWeight: "700" },
    disabled: { opacity: 0.55 },
  });
}
