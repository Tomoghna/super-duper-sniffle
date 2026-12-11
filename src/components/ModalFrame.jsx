import React from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme.js";

export default function ModalFrame({ visible, onClose, eyebrow, title, children }) {
  const { colors } = useAppTheme();
  const styles = makeFrameStyles(colors);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close dialog" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboard}>
          <ScrollView style={styles.card} contentContainerStyle={styles.cardContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.heading}>
              <View><Text style={styles.eyebrow}>{eyebrow}</Text><Text style={styles.title}>{title}</Text></View>
              <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close dialog"><Text style={styles.closeText}>×</Text></Pressable>
            </View>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function useModalStyles() {
  const { colors } = useAppTheme();
  return StyleSheet.create({
  fieldLabel: { color: colors.muted, fontSize: 11, fontWeight: "600", marginTop: 13, marginBottom: 6 },
  input: { minHeight: 43, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 11, color: colors.ink, fontSize: 12, backgroundColor: colors.surfaceAlt },
  error: { minHeight: 15, marginTop: 8, color: colors.danger, fontSize: 10 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 8 },
  secondaryButton: { minHeight: 40, paddingHorizontal: 15, borderRadius: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  secondaryText: { color: colors.ink, fontSize: 11, fontWeight: "600" },
  primaryButton: { minHeight: 40, paddingHorizontal: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  primaryText: { color: colors.darkSurface, fontSize: 11, fontWeight: "700" },
  });
}

function makeFrameStyles(colors) {
  return StyleSheet.create({
  backdrop: { flex: 1, padding: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.overlay },
  keyboard: { width: "100%", maxWidth: 450 },
  card: { width: "100%", maxHeight: "90%", borderRadius: 16, backgroundColor: colors.surface },
  cardContent: { padding: 20 },
  heading: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 },
  eyebrow: { color: colors.accentStrong, fontSize: 9, fontWeight: "700", letterSpacing: 1.4, marginBottom: 5 },
  title: { color: colors.ink, fontSize: 19, fontWeight: "700", letterSpacing: -0.5 },
  close: { width: 30, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.surfaceAlt },
  closeText: { color: colors.muted, fontSize: 21, lineHeight: 25 },
  });
}
