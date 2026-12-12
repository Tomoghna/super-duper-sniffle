import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, formatDate } from "../formatters.js";
import BottomNotice from "../components/BottomNotice.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import SectionCard from "../components/SectionCard.jsx";
import StatCard from "../components/StatCard.jsx";
import { confirmAction } from "../confirmAction.js";
import { useAppTheme } from "../theme.js";

export default function PaymentsScreen({ members, payments, onRecordCash, onVerifyCash }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const memberById = new Map(members.map((member) => [member.id, member]));
  const paid = payments.filter((payment) => payment.status === "Paid");
  const cashToVerify = payments.filter((payment) => payment.method === "Cash" && payment.status === "Pending verification");
  const monthRevenue = paid.filter((payment) => payment.date.getMonth() === new Date().getMonth()
    && payment.date.getFullYear() === new Date().getFullYear())
    .reduce((total, payment) => total + payment.amount, 0);
  const sortedPayments = [...payments].sort((a, b) => {
    const aNeedsReview = a.method === "Cash" && a.status === "Pending verification";
    const bNeedsReview = b.method === "Cash" && b.status === "Pending verification";
    if (aNeedsReview !== bNeedsReview) return aNeedsReview ? -1 : 1;
    return b.date - a.date;
  });

  function confirmCash(payment, member) {
    confirmAction(
      "Verify cash payment?",
      `Confirm ${formatCurrency(payment.amount)} cash received from ${member.name} for the ${payment.plan} plan? Their membership will be updated.`,
      "Verify & activate",
      () => onVerifyCash(payment),
      { cancelLabel: "Not yet" },
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="ACCOUNTS" title="Payments" subtitle="Record cash received and review payments." />
      <View style={styles.stats}>
        <StatCard label="Collected this month" value={formatCurrency(monthRevenue)} note="Verified and paid" icon="₹" />
        <StatCard label="Cash to verify" value={cashToVerify.length} note="Membership not active yet" icon="◷" tone="peach" />
      </View>
      <Pressable onPress={onRecordCash} style={styles.recordButton} accessibilityRole="button">
        <Text style={styles.recordIcon}>＋</Text>
        <View style={styles.recordCopy}>
          <Text style={styles.recordTitle}>Record cash received</Text>
          <Text style={styles.recordSubtitle}>Submit a payment for admin verification</Text>
        </View>
        <Text style={styles.recordArrow}>›</Text>
      </Pressable>
      <SectionCard title="Payment activity" action={`${cashToVerify.length} TO VERIFY`}>
        {sortedPayments.map((payment) => {
          const member = memberById.get(payment.memberId);
          if (!member) return null;
          const needsVerification = payment.method === "Cash" && payment.status === "Pending verification";
          const statusLabel = payment.verifiedBy ? "Verified by admin" : payment.status;
          return (
            <View style={styles.transaction} key={payment.reference}>
              <View style={styles.transactionTop}>
                <View style={styles.transactionMember}>
                  <Text style={styles.name}>{member.name}</Text>
                  <Text style={styles.meta}>{payment.reference} · {payment.method} · {formatDate(payment.date, { day: "numeric", month: "short" })}</Text>
                </View>
                <Text style={styles.amount}>{formatCurrency(payment.amount)}</Text>
              </View>
              <View style={styles.transactionBottom}>
                <Text style={[styles.status, needsVerification ? styles.pending : payment.status === "Paid" ? styles.paid : styles.pending]}>
                  {statusLabel}
                </Text>
                {needsVerification && (
                  <Pressable onPress={() => confirmCash(payment, member)} style={styles.verifyButton} accessibilityRole="button">
                    <Text style={styles.verifyText}>Verify &amp; activate</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })}
      </SectionCard>
      <BottomNotice title="Cash activates after verification.">Confirm the cash was received before approving. The membership plan and expiry date update only after verification.</BottomNotice>
      <BottomNotice title="Razorpay is not connected.">Online payment history is sample data; the app cannot collect real digital payments yet.</BottomNotice>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  content: { padding: 18, paddingBottom: 26 },
  stats: { flexDirection: "row", gap: 10, marginBottom: 13 },
  recordButton: { minHeight: 65, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14, marginBottom: 14, borderRadius: 12, backgroundColor: colors.darkSurface },
  recordIcon: { color: colors.accent, fontSize: 22, fontWeight: "400" },
  recordCopy: { flex: 1 },
  recordTitle: { color: colors.darkText, fontSize: 11, fontWeight: "700" },
  recordSubtitle: { color: colors.muted, fontSize: 9, marginTop: 4 },
  recordArrow: { color: colors.accent, fontSize: 23 },
  transaction: { paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  transactionTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  transactionMember: { flex: 1 },
  name: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  amount: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  meta: { color: colors.muted, fontSize: 9, marginTop: 4 },
  transactionBottom: { minHeight: 29, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 5 },
  status: { flex: 1, fontSize: 9, fontWeight: "700" },
  paid: { color: colors.success },
  pending: { color: colors.warning },
  verifyButton: { minHeight: 30, justifyContent: "center", paddingHorizontal: 10, borderRadius: 7, backgroundColor: colors.accentSoft },
  verifyText: { color: colors.accentStrong, fontSize: 9, fontWeight: "700" },
  });
}
