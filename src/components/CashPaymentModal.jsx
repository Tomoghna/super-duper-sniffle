import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency } from "../formatters.js";
import { useAppTheme } from "../theme.js";
import MemberRow from "./MemberRow.jsx";
import ModalFrame, { useModalStyles } from "./ModalFrame.jsx";

export default function CashPaymentModal({ visible, members, plans, onClose, onSave }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const modalStyles = useModalStyles();
  const [memberId, setMemberId] = useState("");
  const [planName, setPlanName] = useState(plans[0]?.name || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setMemberId(members[0]?.id || "");
      setPlanName(plans[0]?.name || "");
      setError("");
      setSaving(false);
    }
  }, [visible, members, plans]);

  const selectedPlan = plans.find((plan) => plan.name === planName);

  async function submit() {
    if (!members.some((member) => member.id === memberId) || !selectedPlan) {
      setError("Choose a member and membership plan.");
      return;
    }
    setSaving(true);
    try {
      await onSave({ memberId, plan: selectedPlan });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalFrame visible={visible} onClose={onClose} eyebrow="FRONT DESK" title="Record cash received">
      <Text style={modalStyles.fieldLabel}>Member</Text>
      <ScrollView style={styles.memberList} keyboardShouldPersistTaps="handled">
        {members.map((member) => {
          const selected = member.id === memberId;
          return (
            <Pressable key={member.id} onPress={() => setMemberId(member.id)} style={[styles.memberOption, selected && styles.selectedOption]} accessibilityRole="radio" accessibilityState={{ selected }}>
              <MemberRow member={member} compact />
              {selected && <Text style={styles.checkmark}>✓</Text>}
            </Pressable>
          );
        })}
        {!members.length && <Text style={styles.empty}>Add a member before recording payment.</Text>}
      </ScrollView>

      <Text style={modalStyles.fieldLabel}>Membership plan</Text>
      {plans.length
        ? <View style={styles.planChoices}>
          {plans.map((plan) => {
            const selected = planName === plan.name;
            return (
              <Pressable key={plan.name} onPress={() => setPlanName(plan.name)} style={[styles.planChoice, selected && styles.selectedPlan]} accessibilityRole="button" accessibilityState={{ selected }}>
                <Text style={[styles.planName, selected && styles.selectedPlanText]}>{plan.name}</Text>
                <Text style={[styles.planPrice, selected && styles.selectedPlanText]}>{formatCurrency(plan.price)}</Text>
              </Pressable>
            );
          })}
        </View>
        : <Text style={styles.empty}>Add a membership plan before recording a payment.</Text>}
      <View style={styles.amountRow}>
        <Text style={styles.amountLabel}>Cash amount</Text>
        <Text style={styles.amount}>{selectedPlan ? formatCurrency(selectedPlan.price) : "—"}</Text>
      </View>
      <Text style={styles.explanation}>This payment stays pending until an admin verifies the cash. The membership updates only after verification.</Text>
      <Text style={modalStyles.error} accessibilityRole="alert">{error}</Text>
      <View style={modalStyles.actions}>
        <Pressable onPress={onClose} style={modalStyles.secondaryButton} accessibilityRole="button"><Text style={modalStyles.secondaryText}>Cancel</Text></Pressable>
        <Pressable onPress={submit} style={[modalStyles.primaryButton, (!members.length || !plans.length || saving) && styles.disabled]} accessibilityRole="button" disabled={!members.length || !plans.length || saving}><Text style={modalStyles.primaryText}>{saving ? "Submitting..." : "Submit for verification"}</Text></Pressable>
      </View>
    </ModalFrame>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  memberList: { maxHeight: 150, paddingHorizontal: 9, borderWidth: 1, borderColor: colors.line, borderRadius: 9 },
  memberOption: { flexDirection: "row", alignItems: "center", paddingRight: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  selectedOption: { backgroundColor: colors.accentSoft },
  checkmark: { color: colors.accentStrong, fontSize: 15, fontWeight: "700", paddingHorizontal: 6 },
  empty: { color: colors.muted, fontSize: 10, textAlign: "center", padding: 18 },
  planChoices: { flexDirection: "row", gap: 7 },
  planChoice: { flex: 1, minHeight: 44, paddingVertical: 8, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 9 },
  selectedPlan: { backgroundColor: colors.darkSurface, borderColor: colors.darkSurface },
  planName: { color: colors.ink, fontSize: 9, fontWeight: "700" },
  planPrice: { color: colors.muted, fontSize: 8, marginTop: 3 },
  selectedPlanText: { color: "#fff" },
  amountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 },
  amountLabel: { color: colors.muted, fontSize: 11 },
  amount: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  explanation: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 7 },
  disabled: { opacity: 0.5 },
  });
}
