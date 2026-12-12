import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { API_BASE_URL, apiRequest } from "../api.js";
import { useAppTheme } from "../theme.js";

export default function LoginScreen({ onLogin }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await onLogin({ email: email.trim(), password });
      } else if (mode === "request") {
        await apiRequest("/api/auth/password-reset/request", null, {
          method: "POST",
          body: { email: email.trim() },
        });
        setMode("complete");
        setNotice("If an account exists, a reset code will arrive by email. Wait one minute before requesting another code.");
      } else {
        await apiRequest("/api/auth/password-reset/complete", null, {
          method: "POST",
          body: { email: email.trim(), code: resetCode.trim(), password: newPassword },
        });
        setMode("login");
        setPassword("");
        setResetCode("");
        setNewPassword("");
        setNotice("Password reset. Sign in with your new password.");
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The request could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resendCode() {
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await apiRequest("/api/auth/password-reset/request", null, {
        method: "POST",
        body: { email: email.trim() },
      });
      setNotice("If an account exists, a reset code will arrive by email. Wait one minute before requesting another code.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a reset code.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>FITNESS ZONE</Text>
        <Text style={styles.title}>{mode === "login" ? "Sign in" : "Reset password"}</Text>
        <Text style={styles.subtitle}>
          {mode === "login"
            ? "Use your admin, trainer, or member account to continue."
            : "We'll email a one-time code if an account exists for this address."}
        </Text>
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
        {mode === "login" && <>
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
        </>}
        {mode === "complete" && <>
          <Text style={styles.label}>Email code</Text>
          <TextInput
            value={resetCode}
            onChangeText={setResetCode}
            style={styles.input}
            placeholder="6-digit code"
            placeholderTextColor={colors.placeholder}
            keyboardType="number-pad"
            maxLength={6}
            accessibilityLabel="Password reset code"
          />
          <Text style={styles.label}>New password</Text>
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            style={styles.input}
            placeholder="At least 12 characters"
            placeholderTextColor={colors.placeholder}
            secureTextEntry
            autoCapitalize="none"
            accessibilityLabel="New password"
          />
          <Pressable onPress={resendCode} disabled={submitting || !email || !API_BASE_URL} accessibilityRole="button">
            <Text style={styles.link}>Send another code</Text>
          </Pressable>
        </>}
        {!!notice && <Text style={styles.notice} accessibilityRole="status">{notice}</Text>}
        <Text style={styles.error} accessibilityRole="alert">{error}</Text>
        <Pressable
          onPress={submit}
          disabled={submitting || !email || !API_BASE_URL
            || (mode === "login" && !password)
            || (mode === "complete" && (!/^\d{6}$/.test(resetCode.trim()) || newPassword.length < 12))}
          style={[styles.button, (submitting || !email || !API_BASE_URL
            || (mode === "login" && !password)
            || (mode === "complete" && (!/^\d{6}$/.test(resetCode.trim()) || newPassword.length < 12))) && styles.disabled]}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>
            {submitting ? "Please wait..." : mode === "login" ? "Sign in" : mode === "request" ? "Send reset code" : "Reset password"}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setMode(mode === "login" ? "request" : "login");
            setResetCode("");
            setNewPassword("");
            setError("");
            setNotice("");
          }}
          style={styles.modeButton}
          accessibilityRole="button"
        >
          <Text style={styles.link}>{mode === "login" ? "Forgot password?" : "Back to sign in"}</Text>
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
    notice: { color: colors.success, fontSize: 10, lineHeight: 15, marginTop: 8 },
    button: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.accent },
    buttonText: { color: colors.darkSurface, fontSize: 12, fontWeight: "700" },
    modeButton: { alignSelf: "center", paddingVertical: 11 },
    link: { color: colors.accentStrong, fontSize: 10, fontWeight: "700", marginTop: 8 },
    disabled: { opacity: 0.55 },
  });
}
