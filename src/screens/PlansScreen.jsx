import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, getMemberStatus } from "../formatters.js";
import BottomNotice from "../components/BottomNotice.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

export default function PlansScreen({ members, plans, onAddPlan, onEditPlan, onRemovePlan }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);

  function confirmRemove(plan) {
    Alert.alert(
      `Remove ${plan.name}?`,
      "Existing member and payment records will keep their saved plan details. This plan will no longer be available for new memberships.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove plan", style: "destructive", onPress: () => onRemovePlan(plan.name) },
      ],
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="MEMBERSHIPS" title="Plans" subtitle="Create and manage the memberships offered by your gym." />
      {plans.map((plan, index) => {
        const activeCount = members.filter((member) => member.plan === plan.name && !["Expired", "Suspended"].includes(getMemberStatus(member))).length;
        return (
          <View style={[styles.card, index === 1 && styles.featured]} key={plan.name}>
            <View style={styles.cardTop}>
              <Text style={styles.eyebrow}>MEMBERSHIP</Text>
              <View style={styles.actions}>
                <Pressable onPress={() => onEditPlan(plan)} style={styles.editButton} accessibilityRole="button" accessibilityLabel={`Edit ${plan.name} plan`}>
                  <Text style={styles.editText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => confirmRemove(plan)} style={styles.removeButton} accessibilityRole="button" accessibilityLabel={`Remove ${plan.name} plan`}>
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.name}>{plan.name}</Text>
            <Text style={styles.price}>{formatCurrency(plan.price)}<Text style={styles.duration}> / {plan.duration}</Text></Text>
            <Text style={styles.description}>{plan.description}</Text>
            <View style={styles.divider} />
            <Text style={styles.count}>{activeCount} active {activeCount === 1 ? "member" : "members"}</Text>
          </View>
        );
      })}
      {!plans.length && <Text style={styles.empty}>No plans yet. Add a plan to offer memberships.</Text>}
      <Pressable onPress={onAddPlan} style={styles.addButton} accessibilityRole="button">
        <Text style={styles.addText}>＋  Add a plan</Text>
      </Pressable>
      <BottomNotice title="Plans are saved for this demo session.">Changes are held in memory and reset when the app restarts.</BottomNotice>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  content: { padding: 18, paddingBottom: 26 },
  card: { padding: 18, marginBottom: 12, borderRadius: 13, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  featured: { borderColor: colors.accent },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  actions: { flexDirection: "row", gap: 8 },
  editButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: colors.accentSoft },
  editText: { color: colors.accentStrong, fontSize: 9, fontWeight: "700" },
  removeButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: colors.dangerSoft },
  removeText: { color: colors.danger, fontSize: 9, fontWeight: "700" },
  eyebrow: { color: colors.accentStrong, fontSize: 9, fontWeight: "700", letterSpacing: 1.4 },
  name: { color: colors.ink, fontSize: 16, fontWeight: "700", marginTop: 9 },
  price: { color: colors.ink, fontSize: 25, fontWeight: "700", letterSpacing: -0.5, marginTop: 12 },
  duration: { color: colors.muted, fontSize: 11, fontWeight: "400", letterSpacing: 0 },
  description: { color: colors.muted, fontSize: 11, marginTop: 5 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 14 },
  count: { color: colors.muted, fontSize: 10 },
  empty: { color: colors.muted, fontSize: 12, textAlign: "center", paddingVertical: 20 },
  addButton: { minHeight: 44, alignItems: "center", justifyContent: "center", marginBottom: 14, borderRadius: 10, backgroundColor: colors.accent },
  addText: { color: colors.darkSurface, fontSize: 12, fontWeight: "700" },
  });
}
