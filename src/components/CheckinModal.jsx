import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { localDateKey } from "../data.js";
import { getMemberStatus } from "../formatters.js";
import { useAppTheme } from "../theme.js";
import MemberRow from "./MemberRow.jsx";
import ModalFrame, { useModalStyles } from "./ModalFrame.jsx";

export default function CheckinModal({ visible, members, attendance, onClose, onCheckin }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const modalStyles = useModalStyles();
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const eligible = members.filter((member) => !["Expired", "Suspended"].includes(getMemberStatus(member))).sort((a, b) => a.name.localeCompare(b.name));

  useEffect(() => {
    if (visible) {
      setSelectedId(eligible[0]?.id || "");
      setError("");
    }
  }, [visible]);

  function submit() {
    const member = eligible.find((item) => item.id === selectedId);
    if (!member) {
      setError("Choose a member with an active membership.");
      return;
    }
    const today = localDateKey(new Date());
    if (attendance.some((entry) => entry.memberId === member.id && entry.date === today)) {
      setError("This member has already checked in today.");
      return;
    }
    onCheckin(member);
  }

  return (
    <ModalFrame visible={visible} onClose={onClose} eyebrow="FRONT DESK" title="Record attendance">
      <Text style={modalStyles.fieldLabel}>Choose a member</Text>
      <ScrollView style={styles.memberList} keyboardShouldPersistTaps="handled">
        {eligible.map((member) => {
          const selected = member.id === selectedId;
          return (
            <Pressable key={member.id} onPress={() => setSelectedId(member.id)} style={[styles.memberOption, selected && styles.selectedOption]} accessibilityRole="radio" accessibilityState={{ selected }}>
              <MemberRow member={member} compact />
              {selected && <Text style={styles.selectedMark}>✓</Text>}
            </Pressable>
          );
        })}
        {!eligible.length && <Text style={styles.empty}>No active members are available.</Text>}
      </ScrollView>
      <Text style={modalStyles.error} accessibilityRole="alert">{error}</Text>
      <View style={modalStyles.actions}>
        <Pressable onPress={onClose} style={modalStyles.secondaryButton} accessibilityRole="button"><Text style={modalStyles.secondaryText}>Cancel</Text></Pressable>
        <Pressable onPress={submit} style={[modalStyles.primaryButton, !eligible.length && styles.disabled]} accessibilityRole="button" disabled={!eligible.length}><Text style={modalStyles.primaryText}>Check in</Text></Pressable>
      </View>
    </ModalFrame>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  memberList: { maxHeight: 270, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  memberOption: { flexDirection: "row", alignItems: "center", paddingRight: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  selectedOption: { backgroundColor: colors.accentSoft },
  selectedMark: { color: colors.accentStrong, fontSize: 16, fontWeight: "700", paddingHorizontal: 5 },
  empty: { color: colors.muted, fontSize: 11, textAlign: "center", padding: 20 },
  disabled: { opacity: 0.5 },
  });
}
