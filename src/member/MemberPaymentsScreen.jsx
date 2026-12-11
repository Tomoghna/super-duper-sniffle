import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, formatDate } from "../formatters.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

export default function MemberPaymentsScreen({ plans, payments, onPay, onRefresh }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [busyPlan, setBusyPlan] = useState("");

  async function pay(plan) {
    setBusyPlan(plan.name);
    try {
      await onPay(plan);
    } finally {
      setBusyPlan("");
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="MEMBERSHIP" title="Payments" subtitle="Choose a plan and pay securely with Razorpay." />
      <Text style={styles.sectionTitle}>Available plans</Text>
      {plans.map((plan) => (
        <View key={plan.name} style={styles.planCard}>
          <View style={styles.planTop}>
            <View style={styles.planCopy}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDuration}>{plan.duration} · {plan.description}</Text>
            </View>
            <Text style={styles.price}>{formatCurrency(plan.price)}</Text>
          </View>
          <Pressable onPress={() => pay(plan)} disabled={!!busyPlan} style={[styles.payButton, !!busyPlan && styles.disabled]} accessibilityRole="button">
            <Text style={styles.payText}>{busyPlan === plan.name ? "Starting secure checkout..." : "Pay online"}</Text>
          </Pressable>
        </View>
      ))}
      {!plans.length && <Text style={styles.empty}>No plans are available. Contact the gym for help.</Text>}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Payment history</Text>
        <Pressable onPress={onRefresh} accessibilityRole="button"><Text style={styles.refresh}>Refresh</Text></Pressable>
      </View>
      {payments.map((payment) => (
        <View key={payment.id} style={styles.paymentRow}>
          <View style={styles.paymentCopy}>
            <Text style={styles.paymentTitle}>{payment.plan} · {formatCurrency(payment.amount)}</Text>
            <Text style={styles.paymentMeta}>{formatDate(new Date(payment.date), { day: "numeric", month: "short", year: "numeric" })} · {payment.method}</Text>
          </View>
          <Text style={[styles.paymentStatus, payment.status === "Paid" ? styles.paid : styles.pending]}>{payment.status}</Text>
        </View>
      ))}
      {!payments.length && <Text style={styles.empty}>Your payments will appear here.</Text>}
      <Text style={styles.note}>Online payments are confirmed by the gym server after Razorpay verifies the transaction. Never share your OTP or card details with gym staff.</Text>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 28 },
    sectionTitle: { color: colors.ink, fontSize: 13, fontWeight: "700", marginBottom: 8 },
    planCard: { padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    planTop: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
    planCopy: { flex: 1 },
    planName: { color: colors.ink, fontSize: 12, fontWeight: "700" },
    planDuration: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 4 },
    price: { color: colors.accentStrong, fontSize: 13, fontWeight: "700" },
    payButton: { minHeight: 39, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: colors.accent, marginTop: 10 },
    payText: { color: colors.darkSurface, fontSize: 10, fontWeight: "700" },
    disabled: { opacity: 0.6 },
    sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 17, marginBottom: 8 },
    refresh: { color: colors.accentStrong, fontSize: 10, fontWeight: "600" },
    paymentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    paymentCopy: { flex: 1 },
    paymentTitle: { color: colors.ink, fontSize: 10, fontWeight: "600" },
    paymentMeta: { color: colors.muted, fontSize: 8, marginTop: 4 },
    paymentStatus: { fontSize: 9, fontWeight: "700" },
    paid: { color: colors.success },
    pending: { color: colors.warning },
    empty: { color: colors.muted, fontSize: 10, paddingVertical: 12 },
    note: { color: colors.subtle, fontSize: 9, lineHeight: 14, marginTop: 18 },
  });
}
