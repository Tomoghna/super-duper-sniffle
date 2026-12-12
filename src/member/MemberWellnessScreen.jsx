import React, { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Pedometer } from "expo-sensors";
import { apiRequest } from "../api.js";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const mealTypes = ["Breakfast", "Lunch", "Dinner", "Snack"];
const foodGuide = [
  { name: "Idli (2)", calories: 150, note: "Estimate; portion and recipe change calories." },
  { name: "Cooked rice (1 cup)", calories: 205, note: "Pair with vegetables and a protein source." },
  { name: "Boiled egg (1)", calories: 78, note: "A simple protein-rich option." },
  { name: "Banana (1 medium)", calories: 105, note: "A convenient pre- or post-workout snack." },
];

export default function MemberWellnessScreen({ token, onError, onNotice }) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [steps, setSteps] = useState(0);
  const [stepStatus, setStepStatus] = useState("Checking step-counter availability...");
  const [foodLogs, setFoodLogs] = useState([]);
  const [foodName, setFoodName] = useState("");
  const [calories, setCalories] = useState("");
  const [mealType, setMealType] = useState("Snack");
  const [savingFood, setSavingFood] = useState(false);

  async function loadFood() {
    try {
      setFoodLogs(await apiRequest(`/api/member/food?date=${localDateKey()}`, token));
    } catch (error) {
      onError(error);
    }
  }

  async function syncSteps() {
    if (Platform.OS === "web") {
      setStepStatus("Phone step counting is available in the Fitness Zone mobile app.");
      return;
    }
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!available) {
        setStepStatus("This phone does not provide daily step data.");
        return;
      }
      const permission = await Pedometer.requestPermissionsAsync();
      if (!permission.granted) {
        setStepStatus("Allow motion access in phone settings to count steps.");
        return;
      }
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const result = await Pedometer.getStepCountAsync(start, new Date());
      const saved = await apiRequest("/api/member/steps", token, {
        method: "PUT",
        body: { date: localDateKey(), steps: result.steps },
      });
      setSteps(saved.steps);
      setStepStatus("Daily steps from your phone's system pedometer.");
    } catch (error) {
      setStepStatus("Step count is unavailable right now. Check motion permission and try again.");
      onError(error);
    }
  }

  useEffect(() => {
    void loadFood();
    void syncSteps();
    const timer = setInterval(() => { void syncSteps(); }, 60000);
    return () => clearInterval(timer);
  }, [token]);

  async function addFood() {
    const calorieValue = Number(calories);
    if (!foodName.trim() || !Number.isInteger(calorieValue) || calorieValue < 1 || calorieValue > 20000) {
      onNotice("Enter a food name and a valid calorie estimate.");
      return;
    }
    setSavingFood(true);
    try {
      const entry = await apiRequest("/api/member/food", token, {
        method: "POST",
        body: { foodName: foodName.trim(), calories: calorieValue, mealType },
      });
      setFoodLogs((current) => [entry, ...current]);
      setFoodName("");
      setCalories("");
    } catch (error) {
      onError(error);
    } finally {
      setSavingFood(false);
    }
  }

  const totalCalories = foodLogs.reduce((sum, item) => sum + item.calories, 0);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <ScreenTitle eyebrow="DAILY WELLNESS" title="Fitness & food" subtitle="Track steps and log meals. Food calorie values are estimates." />

      <View style={styles.stepCard}>
        <Text style={styles.cardEyebrow}>TODAY'S STEPS</Text>
        <Text style={styles.stepCount}>{steps.toLocaleString()}</Text>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(steps / 8000 * 100, 100)}%` }]} /></View>
        <Text style={styles.stepStatus}>{stepStatus}</Text>
        <Pressable onPress={syncSteps} style={styles.refreshButton} accessibilityRole="button"><Text style={styles.refreshText}>Refresh step count</Text></Pressable>
      </View>

      <View style={styles.guide}>
        <Text style={styles.sectionTitle}>Simple diet guide</Text>
        <Text style={styles.guideText}>Build meals around vegetables or fruit, a protein source, and high-fibre carbohydrates. Drink water regularly and match portions to your needs and activity.</Text>
        <Text style={styles.disclaimer}>General information only, not medical or dietitian advice. Ask a qualified professional for a personalized plan.</Text>
      </View>

      <View style={styles.logger}>
        <View style={styles.calorieHeader}>
          <Text style={styles.sectionTitle}>Food calorie log</Text>
          <Text style={styles.total}>{totalCalories.toLocaleString()} kcal</Text>
        </View>
        <TextInput value={foodName} onChangeText={setFoodName} style={styles.input} placeholder="Food or drink" placeholderTextColor={colors.placeholder} maxLength={100} accessibilityLabel="Food name" />
        <TextInput value={calories} onChangeText={setCalories} style={styles.input} placeholder="Calories (kcal)" placeholderTextColor={colors.placeholder} keyboardType="number-pad" maxLength={5} accessibilityLabel="Estimated calories" />
        <View style={styles.mealTypes}>
          {mealTypes.map((type) => (
            <Pressable key={type} onPress={() => setMealType(type)} style={[styles.mealChip, mealType === type && styles.selectedMeal]} accessibilityRole="button" accessibilityState={{ selected: mealType === type }}>
              <Text style={[styles.mealText, mealType === type && styles.selectedMealText]}>{type}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={addFood} disabled={savingFood} style={[styles.addButton, savingFood && styles.disabled]} accessibilityRole="button"><Text style={styles.addText}>{savingFood ? "Saving..." : "Add food"}</Text></Pressable>
        {foodLogs.map((item) => (
          <View key={item.id} style={styles.foodRow}>
            <View style={styles.foodCopy}><Text style={styles.foodName}>{item.foodName}</Text><Text style={styles.foodMeta}>{item.mealType}</Text></View>
            <Text style={styles.foodCalories}>{item.calories} kcal</Text>
          </View>
        ))}
        {!foodLogs.length && <Text style={styles.empty}>No food logged today.</Text>}
      </View>

      <View style={styles.guide}>
        <Text style={styles.sectionTitle}>Quick calorie estimates</Text>
        {foodGuide.map((item) => (
          <Pressable key={item.name} onPress={() => { setFoodName(item.name); setCalories(String(item.calories)); }} style={styles.guideRow} accessibilityRole="button">
            <View style={styles.foodCopy}><Text style={styles.foodName}>{item.name}</Text><Text style={styles.foodMeta}>{item.note}</Text></View>
            <Text style={styles.foodCalories}>{item.calories} kcal</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: 18, paddingBottom: 28 },
    stepCard: { padding: 16, borderRadius: 14, backgroundColor: colors.darkSurface },
    cardEyebrow: { color: colors.accent, fontSize: 9, fontWeight: "700", letterSpacing: 1.1 },
    stepCount: { color: "#fff", fontSize: 36, fontWeight: "700", marginTop: 6 },
    progressTrack: { height: 7, borderRadius: 8, backgroundColor: "#3d342f", marginTop: 8 },
    progressFill: { height: 7, borderRadius: 8, backgroundColor: colors.accent },
    stepStatus: { color: "#c5bbb5", fontSize: 9, marginTop: 9 },
    refreshButton: { alignSelf: "flex-start", marginTop: 8, paddingVertical: 5 },
    refreshText: { color: colors.accent, fontSize: 9, fontWeight: "700" },
    guide: { padding: 13, marginTop: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    sectionTitle: { color: colors.ink, fontSize: 12, fontWeight: "700" },
    guideText: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 7 },
    disclaimer: { color: colors.subtle, fontSize: 8, lineHeight: 13, marginTop: 8 },
    logger: { padding: 13, marginTop: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
    calorieHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
    total: { color: colors.accentStrong, fontSize: 11, fontWeight: "700" },
    input: { height: 40, paddingHorizontal: 10, marginTop: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 8, color: colors.ink, fontSize: 10, backgroundColor: colors.surfaceAlt },
    mealTypes: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 9 },
    mealChip: { paddingHorizontal: 9, paddingVertical: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 14 },
    selectedMeal: { borderColor: colors.darkSurface, backgroundColor: colors.darkSurface },
    mealText: { color: colors.muted, fontSize: 8, fontWeight: "600" },
    selectedMealText: { color: "#fff" },
    addButton: { minHeight: 38, alignItems: "center", justifyContent: "center", marginTop: 9, borderRadius: 8, backgroundColor: colors.accent },
    addText: { color: colors.darkSurface, fontSize: 10, fontWeight: "700" },
    disabled: { opacity: 0.6 },
    foodRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    foodCopy: { flex: 1 },
    foodName: { color: colors.ink, fontSize: 9, fontWeight: "600" },
    foodMeta: { color: colors.muted, fontSize: 8, lineHeight: 12, marginTop: 3 },
    foodCalories: { color: colors.accentStrong, fontSize: 9, fontWeight: "700" },
    guideRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    empty: { color: colors.muted, fontSize: 9, paddingVertical: 12 },
  });
}
