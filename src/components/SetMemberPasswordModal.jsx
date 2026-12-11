import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import ModalFrame, { useModalStyles } from "./ModalFrame.jsx";

export default function SetMemberPasswordModal({ memberName, visible, onClose, onSave }) {
  const styles = useModalStyles();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setPassword("");
      setError("");
      setSaving(false);
    }
  }, [visible]);

  async function submit() {
    if (password.length < 12) {
      setError("Use at least 12 characters.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await onSave(password);
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalFrame visible={visible} onClose={onClose} eyebrow="MEMBER APP ACCESS" title="Set temporary password">
      <Text style={styles.fieldLabel}>{memberName} will use this with their email to sign in.</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        style={styles.input}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={200}
        accessibilityLabel="Temporary member password"
      />
      <Text style={styles.error} accessibilityRole="alert">{error}</Text>
      <View style={styles.actions}>
        <Pressable onPress={onClose} style={styles.secondaryButton} accessibilityRole="button">
          <Text style={styles.secondaryText}>Cancel</Text>
        </Pressable>
        <Pressable onPress={submit} style={styles.primaryButton} disabled={saving} accessibilityRole="button">
          <Text style={styles.primaryText}>{saving ? "Saving..." : "Save password"}</Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}
