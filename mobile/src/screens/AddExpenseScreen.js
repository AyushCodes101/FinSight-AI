import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import AnimatedScreen from "../components/AnimatedScreen";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import { addExpense, getBudget, setBudget } from "../services/api";
import { CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const QUICK_AMOUNTS = [100, 250, 500, 1000, 2000];

const categoryRules = [
  { key: "food", terms: ["cafe", "coffee", "restaurant", "swiggy", "zomato", "pizza"] },
  { key: "travel", terms: ["uber", "ola", "metro", "cab", "taxi", "fuel", "petrol"] },
  { key: "shopping", terms: ["amazon", "myntra", "mall", "store", "flipkart"] },
  { key: "bills", terms: ["rent", "bill", "electricity", "internet", "broadband", "insurance"] },
];

const getPredictedCategory = (merchantText) => {
  const normalized = merchantText.trim().toLowerCase();
  if (!normalized) {
    return "others";
  }
  const hit = categoryRules.find((rule) =>
    rule.terms.some((term) => normalized.includes(term))
  );
  return hit?.key || "others";
};

export default function AddExpenseScreen({ navigation, route }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const { user } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [salaryInput, setSalaryInput] = useState("");
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const predictedCategory = useMemo(() => getPredictedCategory(merchant), [merchant]);

  const loadSavedSalary = useCallback(async () => {
    try {
      const budgetData = await getBudget(userId);
      if (!budgetData) {
        return;
      }
      setSalaryInput(String(Number(budgetData.monthly_limit || 0)));
    } catch {
    }
  }, [userId]);

  useEffect(() => {
    const prefillMerchant = route?.params?.prefillMerchant;
    const prefillAmount = route?.params?.prefillAmount;

    if (prefillMerchant) {
      setMerchant(prefillMerchant);
    }
    if (prefillAmount) {
      setAmount(prefillAmount);
    }
  }, [route?.params?.prefillAmount, route?.params?.prefillMerchant]);

  useFocusEffect(
    useCallback(() => {
      loadSavedSalary();
    }, [loadSavedSalary])
  );

  const resetForm = () => {
    setMerchant("");
    setAmount("");
  };

  const handleSubmit = async () => {
    const parsedSalary = Number(salaryInput);
    const parsedAmount = Number(amount);
    if (!parsedSalary || parsedSalary <= 0) {
      setError("Enter your total monthly salary first.");
      return;
    }
    if (!merchant.trim()) {
      setError("Merchant name is required.");
      return;
    }
    if (!parsedAmount || parsedAmount <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await setBudget({
        user_id: userId,
        monthly_limit: parsedSalary,
      });
      await addExpense({
        user_id: userId,
        amount: parsedAmount,
        merchant: merchant.trim(),
      });
      resetForm();
      Alert.alert("Saved", "Salary and expense saved successfully.", [
        {
          text: "Back to Dashboard",
          onPress: () => navigation.navigate("Dashboard"),
        },
        {
          text: "Add Another",
          style: "cancel",
        },
      ]);
    } catch (submitError) {
      setError(submitError.message || "Unable to save expense.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <KeyboardAvoidingView
          style={styles.wrapper}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>Add Salary & Expense</Text>
            <Text style={styles.subtitle}>
              Set your monthly salary, then add expenses so insights can track spending and savings.
            </Text>

            <View style={styles.formCard}>
              <Text style={styles.label}>Total Monthly Salary ({CURRENCY_SYMBOL})</Text>
              <TextInput
                value={salaryInput}
                onChangeText={setSalaryInput}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholder="e.g. 50000"
                placeholderTextColor="#6D849F"
                editable={!submitting}
              />

              <Text style={styles.label}>Merchant</Text>
              <TextInput
                value={merchant}
                onChangeText={setMerchant}
                style={styles.input}
                placeholder="e.g. Starbucks, Uber, Electricity Bill"
                placeholderTextColor="#6D849F"
                editable={!submitting}
              />

              <View style={styles.predictionRow}>
                <Text style={styles.predictionLabel}>Predicted Category</Text>
                <Text style={styles.predictionValue}>{predictedCategory.toUpperCase()}</Text>
              </View>

              <Text style={styles.label}>Amount ({CURRENCY_SYMBOL})</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholder="e.g. 499.00"
                placeholderTextColor="#6D849F"
                editable={!submitting}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickAmounts}>
                {QUICK_AMOUNTS.map((value) => (
                  <Pressable
                    key={value}
                    style={styles.amountChip}
                    onPress={() => setAmount(String(value))}
                    disabled={submitting}
                  >
                    <Text style={styles.amountChipText}>
                      {CURRENCY_SYMBOL} {value}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                <Text style={styles.submitButtonText}>{submitting ? "Saving..." : "Save Expense"}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 24,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 20,
  },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 12,
    color: colors.textPrimary,
    fontSize: 15,
    backgroundColor: colors.cardSoft,
  },
  predictionRow: {
    marginBottom: 14,
    backgroundColor: colors.cardSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  predictionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  predictionValue: {
    color: colors.accent,
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 0.5,
  },
  quickAmounts: {
    paddingVertical: 4,
    gap: 8,
    marginBottom: 8,
  },
  amountChip: {
    borderRadius: 999,
    backgroundColor: colors.cardSoft,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  amountChipText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 12,
  },
  submitButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 6,
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
    fontSize: 15,
  },
  errorText: {
    color: colors.warning,
    marginBottom: 10,
    lineHeight: 18,
  },
});
