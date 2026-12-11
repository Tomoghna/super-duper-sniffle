import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { formatCurrency } from "../formatters.js";
import { useAppTheme } from "../theme.js";
import ModalFrame, { useModalStyles } from "./ModalFrame.jsx";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  plan: "",
  passportPhotoUri: "",
  aadhaarPhotoUri: "",
  dateOfBirth: "",
  heightCm: "",
  weightKg: "",
  address: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
};

export default function AddMemberModal({ visible, plans, onClose, onSave }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const modalStyles = useModalStyles();
  const [values, setValues] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValues({ ...emptyForm, plan: plans[0]?.name || "" });
      setError("");
      setSaving(false);
    }
  }, [plans, visible]);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function pickPhoto(field) {
    setError("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Allow photo library access to select the required Aadhaar image.");
        return;
      }
      const isPassportPhoto = field === "passportPhotoUri";
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: isPassportPhoto,
        ...(isPassportPhoto ? { aspect: [3, 4] } : {}),
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        update(field, result.assets[0].uri);
      }
    } catch (pickerError) {
      setError(pickerError instanceof Error
        ? `Couldn't open the photo library: ${pickerError.message}`
        : "Couldn't open the photo library.");
    }
  }

  async function submit() {
    setError("");
    const plan = plans.find((item) => item.name === values.plan);
    if (!values.name.trim() || !values.email.trim() || !values.phone.trim()) {
      setError("Complete the name, email, and phone fields.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (values.password.length < 12) {
      setError("Set a temporary login password with at least 12 characters.");
      return;
    }
    if (!values.aadhaarPhotoUri) {
      setError("Add an Aadhaar card photo before creating this member.");
      return;
    }
    if (values.heightCm && (!Number.isFinite(Number(values.heightCm)) || Number(values.heightCm) <= 0)) {
      setError("Enter a valid height in centimeters.");
      return;
    }
    if (values.weightKg && (!Number.isFinite(Number(values.weightKg)) || Number(values.weightKg) <= 0)) {
      setError("Enter a valid weight in kilograms.");
      return;
    }
    if (!plan) {
      setError("Choose a valid membership plan.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
        plan: plan.name,
        passportPhotoUri: values.passportPhotoUri || null,
        aadhaarPhotoUri: values.aadhaarPhotoUri,
        dateOfBirth: values.dateOfBirth.trim(),
        heightCm: values.heightCm.trim(),
        weightKg: values.weightKg.trim(),
        address: values.address.trim(),
        emergencyContactName: values.emergencyContactName.trim(),
        emergencyContactPhone: values.emergencyContactPhone.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalFrame visible={visible} onClose={onClose} eyebrow="MEMBER DIRECTORY" title="Add a member">
      <Text style={modalStyles.fieldLabel}>Full name *</Text>
      <TextInput value={values.name} onChangeText={(value) => update("name", value)} style={modalStyles.input} autoCapitalize="words" maxLength={80} accessibilityLabel="Full name" />
      <Text style={modalStyles.fieldLabel}>Email address *</Text>
      <TextInput value={values.email} onChangeText={(value) => update("email", value)} style={modalStyles.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={120} accessibilityLabel="Email address" />
      <Text style={modalStyles.fieldLabel}>Phone number *</Text>
      <TextInput value={values.phone} onChangeText={(value) => update("phone", value)} style={modalStyles.input} keyboardType="phone-pad" maxLength={24} accessibilityLabel="Phone number" />
      <Text style={modalStyles.fieldLabel}>Temporary member-app password *</Text>
      <TextInput
        value={values.password}
        onChangeText={(value) => update("password", value)}
        style={modalStyles.input}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={200}
        accessibilityLabel="Temporary member app password"
      />
      <Text style={styles.privacyNote}>Give this password to the member securely. They can sign in to the member app with this email and password.</Text>

      <Text style={styles.sectionTitle}>Photos &amp; documents</Text>
      <PhotoField
        label="Passport-size photo"
        detail="Optional"
        uri={values.passportPhotoUri}
        onPress={() => pickPhoto("passportPhotoUri")}
        onRemove={() => update("passportPhotoUri", "")}
        variant="portrait"
      />
      <PhotoField
        label="Aadhaar card photo *"
        detail="Required to create a member"
        uri={values.aadhaarPhotoUri}
        onPress={() => pickPhoto("aadhaarPhotoUri")}
        onRemove={() => update("aadhaarPhotoUri", "")}
        variant="document"
      />
      <Text style={styles.privacyNote}>Photos are encrypted on the gym server and available only through the authenticated admin API.</Text>

      <Text style={styles.sectionTitle}>Personal details</Text>
      <Text style={modalStyles.fieldLabel}>Date of birth</Text>
      <TextInput value={values.dateOfBirth} onChangeText={(value) => update("dateOfBirth", value)} style={modalStyles.input} placeholder="YYYY-MM-DD" placeholderTextColor={colors.placeholder} accessibilityLabel="Date of birth" />
      <View style={styles.measurements}>
        <View style={styles.measurementField}>
          <Text style={modalStyles.fieldLabel}>Height (cm)</Text>
          <TextInput value={values.heightCm} onChangeText={(value) => update("heightCm", value)} style={modalStyles.input} keyboardType="decimal-pad" maxLength={6} accessibilityLabel="Height in centimeters" />
        </View>
        <View style={styles.measurementField}>
          <Text style={modalStyles.fieldLabel}>Weight (kg)</Text>
          <TextInput value={values.weightKg} onChangeText={(value) => update("weightKg", value)} style={modalStyles.input} keyboardType="decimal-pad" maxLength={6} accessibilityLabel="Weight in kilograms" />
        </View>
      </View>
      <Text style={modalStyles.fieldLabel}>Address</Text>
      <TextInput
        value={values.address}
        onChangeText={(value) => update("address", value)}
        style={[modalStyles.input, styles.addressInput]}
        multiline
        textAlignVertical="top"
        maxLength={300}
        accessibilityLabel="Address"
      />

      <Text style={styles.sectionTitle}>Emergency contact</Text>
      <Text style={modalStyles.fieldLabel}>Contact name</Text>
      <TextInput value={values.emergencyContactName} onChangeText={(value) => update("emergencyContactName", value)} style={modalStyles.input} autoCapitalize="words" maxLength={80} accessibilityLabel="Emergency contact name" />
      <Text style={modalStyles.fieldLabel}>Contact phone</Text>
      <TextInput value={values.emergencyContactPhone} onChangeText={(value) => update("emergencyContactPhone", value)} style={modalStyles.input} keyboardType="phone-pad" maxLength={24} accessibilityLabel="Emergency contact phone" />

      <Text style={modalStyles.fieldLabel}>Membership plan *</Text>
      {plans.length
        ? <View style={styles.planChoices}>
          {plans.map((plan) => {
            const selected = values.plan === plan.name;
            return (
              <Pressable key={plan.name} onPress={() => update("plan", plan.name)} style={[styles.planChoice, selected && styles.selectedPlan]} accessibilityRole="button" accessibilityState={{ selected }}>
                <Text style={[styles.planName, selected && styles.selectedText]}>{plan.name}</Text>
                <Text style={[styles.planPrice, selected && styles.selectedText]}>{formatCurrency(plan.price)}</Text>
              </Pressable>
            );
          })}
        </View>
        : <Text style={styles.noPlans}>No membership plans are available. Add a plan before creating a member.</Text>}
      <Text style={modalStyles.error} accessibilityRole="alert">{error}</Text>
      <View style={modalStyles.actions}>
        <Pressable onPress={onClose} style={modalStyles.secondaryButton} accessibilityRole="button"><Text style={modalStyles.secondaryText}>Cancel</Text></Pressable>
        <Pressable onPress={submit} style={[modalStyles.primaryButton, (!plans.length || saving) && styles.disabled]} accessibilityRole="button" disabled={!plans.length || saving}><Text style={modalStyles.primaryText}>{saving ? "Saving..." : "Add member"}</Text></Pressable>
      </View>
    </ModalFrame>
  );
}

function PhotoField({ label, detail, uri, onPress, onRemove, variant }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const isPortrait = variant === "portrait";
  return (
    <View style={styles.photoField}>
      <View style={styles.photoCopy}>
        <Text style={styles.photoLabel}>{label}</Text>
        <Text style={styles.photoDetail}>{detail}</Text>
        <View style={styles.photoActions}>
          <Pressable onPress={onPress} style={styles.photoButton} accessibilityRole="button">
            <Text style={styles.photoButtonText}>{uri ? "Change photo" : "Choose photo"}</Text>
          </Pressable>
          {uri && <Pressable onPress={onRemove} accessibilityRole="button"><Text style={styles.removeText}>Remove</Text></Pressable>}
        </View>
      </View>
      {uri
        ? <Image source={{ uri }} style={[styles.preview, isPortrait ? styles.portraitPreview : styles.documentPreview]} resizeMode="cover" />
        : <View style={[styles.photoPlaceholder, isPortrait ? styles.portraitPreview : styles.documentPreview]}><Text style={styles.placeholderIcon}>{isPortrait ? "＋" : "▤"}</Text></View>}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  sectionTitle: { color: colors.ink, fontSize: 12, fontWeight: "700", marginTop: 21, marginBottom: 2 },
  measurements: { flexDirection: "row", gap: 10 },
  measurementField: { flex: 1 },
  addressInput: { minHeight: 76, paddingTop: 10 },
  photoField: { minHeight: 100, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 11, marginTop: 9, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surfaceAlt },
  photoCopy: { flex: 1 },
  photoLabel: { color: colors.ink, fontSize: 10, fontWeight: "700" },
  photoDetail: { color: colors.muted, fontSize: 9, marginTop: 4 },
  photoActions: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 9 },
  photoButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7, backgroundColor: colors.accentSoft },
  photoButtonText: { color: colors.accentStrong, fontSize: 9, fontWeight: "700" },
  removeText: { color: colors.danger, fontSize: 9, fontWeight: "600" },
  photoPlaceholder: { alignItems: "center", justifyContent: "center", borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, backgroundColor: colors.surface },
  portraitPreview: { width: 58, height: 72, borderRadius: 8 },
  documentPreview: { width: 88, height: 60, borderRadius: 7 },
  preview: { backgroundColor: colors.surfaceAlt },
  placeholderIcon: { color: colors.subtle, fontSize: 20 },
  privacyNote: { color: colors.muted, fontSize: 9, lineHeight: 13, marginTop: 8 },
  planChoices: { flexDirection: "row", gap: 7 },
  noPlans: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 8 },
  disabled: { opacity: 0.5 },
  planChoice: { flex: 1, paddingVertical: 9, paddingHorizontal: 5, alignItems: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: colors.surface },
  selectedPlan: { backgroundColor: colors.darkSurface, borderColor: colors.darkSurface },
  planName: { color: colors.ink, fontSize: 9, fontWeight: "700" },
  planPrice: { color: colors.muted, fontSize: 8, marginTop: 4 },
  selectedText: { color: "#fff" },
  });
}
