import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppTheme } from "../theme.js";
import ModalFrame, { useModalStyles } from "./ModalFrame.jsx";

const blankPlan = { name: "", price: "", durationMonths: "1", description: "" };

export default function PlanEditorModal({ visible, plan, plans, onClose, onSave }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const modalStyles = useModalStyles();
  const [values, setValues] = useState(blankPlan);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValues(plan
        ? {
          name: plan.name,
          price: String(plan.price),
          durationMonths: String(Number.parseInt(plan.duration, 10)),
          description: plan.description || "",
        }
        : { ...blankPlan });
      setError("");
      setSaving(false);
    }
  }, [plan, visible]);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError("");
    const name = values.name.trim();
    const price = Number(values.price);
    const durationMonths = Number(values.durationMonths);
    const duplicate = plans.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.name !== plan?.name);

    if (!name) {
      setError("Enter a plan name.");
      return;
    }
    if (duplicate) {
      setError("A plan with this name already exists.");
      return;
    }
    if (!Number.isInteger(price) || price <= 0) {
      setError("Enter a valid whole-number price greater than zero.");
      return;
    }
    if (!Number.isInteger(durationMonths) || durationMonths <= 0) {
      setError("Enter a valid whole-number duration greater than zero.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name,
        price,
        duration: `${durationMonths} ${durationMonths === 1 ? "month" : "months"}`,
        description: values.description.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalFrame visible={visible} onClose={onClose} eyebrow="MEMBERSHIPS" title={plan ? "Edit plan" : "Add a plan"}>
      <Text style={modalStyles.fieldLabel}>Plan name *</Text>
      <TextInput value={values.name} onChangeText={(value) => update("name", value)} style={modalStyles.input} autoCapitalize="words" maxLength={50} accessibilityLabel="Plan name" />
      <Text style={modalStyles.fieldLabel}>Price (INR) *</Text>
      <TextInput value={values.price} onChangeText={(value) => update("price", value)} style={modalStyles.input} keyboardType="number-pad" maxLength={9} accessibilityLabel="Plan price in rupees" />
      <Text style={modalStyles.fieldLabel}>Duration (months) *</Text>
      <TextInput value={values.durationMonths} onChangeText={(value) => update("durationMonths", value)} style={modalStyles.input} keyboardType="number-pad" maxLength={3} accessibilityLabel="Plan duration in months" />
      <Text style={modalStyles.fieldLabel}>Description</Text>
      <TextInput
        value={values.description}
        onChangeText={(value) => update("description", value)}
        style={[modalStyles.input, styles.descriptionInput]}
        multiline
        textAlignVertical="top"
        maxLength={160}
        accessibilityLabel="Plan description"
      />
      <Text style={modalStyles.error} accessibilityRole="alert">{error}</Text>
      <View style={modalStyles.actions}>
        <Pressable onPress={onClose} style={modalStyles.secondaryButton} accessibilityRole="button">
          <Text style={modalStyles.secondaryText}>Cancel</Text>
        </Pressable>
        <Pressable onPress={submit} style={[modalStyles.primaryButton, saving && styles.disabled]} accessibilityRole="button" disabled={saving}>
          <Text style={modalStyles.primaryText}>{saving ? "Saving..." : plan ? "Save changes" : "Add plan"}</Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

function makeStyles() {
  return StyleSheet.create({
    descriptionInput: { minHeight: 76, paddingTop: 10 },
    disabled: { opacity: 0.5 },
  });
}
