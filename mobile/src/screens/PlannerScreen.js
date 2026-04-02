import React, { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import AnimatedScreen from "../components/AnimatedScreen";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import {
  assistantChat, contributeToSavingsGoal, createRecurringExpense, createSavingsGoal, deleteRecurringExpense, deleteSavingsGoal, getBudget, getRecurringExpenses, getSavingsGoals, runWhatIfPlanner, setBudget, updateRecurringExpense } from "../services/api";
import { CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const CATEGORY_KEYS = ["food", "travel", "shopping", "bills", "others"];
const QUICK_CUT_OPTIONS = [0, 5, 10, 15, 20, 30];
const QUICK_DAYS_OPTIONS = [0, 2, 4, 6, 8];

const defaultChatMessage = {
  role: "assistant",
  content:
    "Hi! I am your FinSight coach. Ask me about overspending, savings targets, or a recovery plan.",
};

const toAmount = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 0;
  }
  return number;
};

const formatAmount = (value) => `${CURRENCY_SYMBOL} ${Number(value || 0).toFixed(2)}`;

export default function PlannerScreen() {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const { user } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [budgetInput, setBudgetInput] = useState("");
  const [categoryBudgetInputs, setCategoryBudgetInputs] = useState({
    food: "",
    travel: "",
    shopping: "",
    bills: "",
    others: "",
  });
  const [savingBudget, setSavingBudget] = useState(false);

  const [whatIfNoSpendDays, setWhatIfNoSpendDays] = useState(4);
  const [whatIfGlobalCut, setWhatIfGlobalCut] = useState(10);
  const [whatIfCategoryCuts, setWhatIfCategoryCuts] = useState({
    food: "10",
    travel: "10",
    shopping: "12",
    bills: "5",
    others: "8",
  });
  const [scenario, setScenario] = useState(null);
  const [runningScenario, setRunningScenario] = useState(false);

  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);
  const [goals, setGoals] = useState([]);

  const [recMerchant, setRecMerchant] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recFrequency, setRecFrequency] = useState("monthly");
  const [recInterval, setRecInterval] = useState("1");
  const [savingRecurring, setSavingRecurring] = useState(false);
  const [recurringExpenses, setRecurringExpenses] = useState([]);

  const [chatMessages, setChatMessages] = useState([defaultChatMessage]);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [chatSuggestions, setChatSuggestions] = useState([]);

  const loadPlanner = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const [budgetData, goalsData, recurringData] = await Promise.all([
        getBudget(userId),
        getSavingsGoals(userId),
        getRecurringExpenses(userId),
      ]);

      setBudgetInput(String(Number(budgetData?.monthly_limit || 0)));
      const categoryLimits = budgetData?.category_limits || {};
      setCategoryBudgetInputs({
        food: categoryLimits.food ? String(Number(categoryLimits.food)) : "",
        travel: categoryLimits.travel ? String(Number(categoryLimits.travel)) : "",
        shopping: categoryLimits.shopping ? String(Number(categoryLimits.shopping)) : "",
        bills: categoryLimits.bills ? String(Number(categoryLimits.bills)) : "",
        others: categoryLimits.others ? String(Number(categoryLimits.others)) : "",
      });
      setGoals(goalsData?.goals || []);
      setRecurringExpenses(recurringData?.recurring_expenses || []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load planner.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadPlanner();
    }, [loadPlanner])
  );

  const parsedCategoryCuts = useMemo(() => {
    const normalized = {};
    CATEGORY_KEYS.forEach((key) => {
      const amount = toAmount(whatIfCategoryCuts[key]);
      if (amount > 0) {
        normalized[key] = Math.min(100, amount);
      }
    });
    return normalized;
  }, [whatIfCategoryCuts]);

  const parsedCategoryBudgets = useMemo(() => {
    const normalized = {};
    CATEGORY_KEYS.forEach((key) => {
      const amount = toAmount(categoryBudgetInputs[key]);
      if (amount > 0) {
        normalized[key] = amount;
      }
    });
    return normalized;
  }, [categoryBudgetInputs]);

  const saveCategoryBudgets = async () => {
    const monthlyLimit = toAmount(budgetInput);
    if (monthlyLimit <= 0) {
      Alert.alert("Invalid Budget", "Please enter a valid monthly budget.");
      return;
    }
    setSavingBudget(true);
    try {
      await setBudget({
        user_id: userId,
        monthly_limit: monthlyLimit,
        category_limits: parsedCategoryBudgets,
      });
      Alert.alert("Saved", "Budget and category limits updated.");
    } catch (saveError) {
      Alert.alert("Save Failed", saveError.message || "Could not save budget.");
    } finally {
      setSavingBudget(false);
    }
  };

  const runScenario = async () => {
    setRunningScenario(true);
    try {
      const response = await runWhatIfPlanner({
        user_id: userId,
        no_spend_days: whatIfNoSpendDays,
        global_cut_percentage: whatIfGlobalCut,
        category_reduction_percentages: parsedCategoryCuts,
      });
      setScenario(response);
    } catch (scenarioError) {
      Alert.alert("Planner Error", scenarioError.message || "Could not run scenario.");
    } finally {
      setRunningScenario(false);
    }
  };

  const handleCreateGoal = async () => {
    const target = toAmount(goalTarget);
    const current = toAmount(goalCurrent);
    if (!goalTitle.trim()) {
      Alert.alert("Goal Title Missing", "Enter a goal title.");
      return;
    }
    if (target <= 0) {
      Alert.alert("Target Missing", "Enter a valid target amount.");
      return;
    }
    setSavingGoal(true);
    try {
      const response = await createSavingsGoal({
        user_id: userId,
        title: goalTitle.trim(),
        target_amount: target,
        current_amount: current > 0 ? current : 0,
      });
      setGoals((prev) => [response, ...prev]);
      setGoalTitle("");
      setGoalTarget("");
      setGoalCurrent("");
    } catch (goalError) {
      Alert.alert("Goal Error", goalError.message || "Could not create goal.");
    } finally {
      setSavingGoal(false);
    }
  };

  const handleContributeGoal = async (goal) => {
    try {
      const response = await contributeToSavingsGoal(goal.id, {
        user_id: userId,
        amount: 500,
      });
      setGoals((prev) => prev.map((item) => (item.id === goal.id ? response : item)));
    } catch (goalError) {
      Alert.alert("Contribution Failed", goalError.message || "Could not add contribution.");
    }
  };

  const handleDeleteGoal = async (goal) => {
    try {
      await deleteSavingsGoal(goal.id, userId);
      setGoals((prev) => prev.filter((item) => item.id !== goal.id));
    } catch (goalError) {
      Alert.alert("Delete Failed", goalError.message || "Could not delete goal.");
    }
  };

  const handleCreateRecurring = async () => {
    const amount = toAmount(recAmount);
    const intervalValue = Math.max(1, toAmount(recInterval) || 1);
    if (!recMerchant.trim() || amount <= 0) {
      Alert.alert("Recurring Expense", "Enter merchant and valid amount.");
      return;
    }

    setSavingRecurring(true);
    try {
      const response = await createRecurringExpense({
        user_id: userId,
        merchant: recMerchant.trim(),
        amount,
        frequency: recFrequency,
        interval: intervalValue,
      });
      setRecurringExpenses((prev) => [response, ...prev]);
      setRecMerchant("");
      setRecAmount("");
      setRecInterval("1");
    } catch (recurringError) {
      Alert.alert("Recurring Error", recurringError.message || "Could not create recurring expense.");
    } finally {
      setSavingRecurring(false);
    }
  };

  const handleToggleRecurring = async (item) => {
    try {
      const response = await updateRecurringExpense(item.id, {
        user_id: userId,
        active: !item.active,
      });
      setRecurringExpenses((prev) => prev.map((rec) => (rec.id === item.id ? response : rec)));
    } catch (toggleError) {
      Alert.alert("Update Failed", toggleError.message || "Could not update recurring expense.");
    }
  };

  const handleDeleteRecurring = async (item) => {
    try {
      await deleteRecurringExpense(item.id, userId);
      setRecurringExpenses((prev) => prev.filter((rec) => rec.id !== item.id));
    } catch (deleteError) {
      Alert.alert("Delete Failed", deleteError.message || "Could not delete recurring expense.");
    }
  };

  const handleSendChat = async (forcedPrompt = "") => {
    const message = (forcedPrompt || chatInput).trim();
    if (!message || sendingChat) {
      return;
    }

    const nextMessages = [...chatMessages, { role: "user", content: message }];
    setChatMessages(nextMessages);
    setChatInput("");
    setSendingChat(true);

    try {
      const history = nextMessages
        .slice(-10)
        .filter((item) => item.role === "user" || item.role === "assistant")
        .map((item) => ({ role: item.role, content: item.content }));

      const response = await assistantChat({
        user_id: userId,
        message,
        history,
      });

      setChatMessages((prev) => [...prev, { role: "assistant", content: response.reply }]);
      setChatSuggestions(response.suggestions || []);
    } catch (chatError) {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: chatError.message || "I could not process that right now. Try again.",
        },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Loading planner..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer>
        <ErrorState message={error} onRetry={() => loadPlanner()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadPlanner(true)}
              tintColor={colors.accent}
            />
          }
        >
          <Text style={styles.title}>Planner Studio</Text>
          <Text style={styles.subtitle}>
            Build category budgets, recurring payments, savings goals, and AI-driven scenarios.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Category Budget Studio</Text>
            <TextInput
              value={budgetInput}
              onChangeText={setBudgetInput}
              keyboardType="decimal-pad"
              placeholder="Monthly budget"
              placeholderTextColor="#6A8797"
              style={styles.input}
            />
            {CATEGORY_KEYS.map((key) => (
              <View key={key} style={styles.inlineRow}>
                <Text style={styles.inlineLabel}>{key.toUpperCase()}</Text>
                <TextInput
                  value={categoryBudgetInputs[key]}
                  onChangeText={(value) =>
                    setCategoryBudgetInputs((prev) => ({ ...prev, [key]: value }))
                  }
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#6A8797"
                  style={styles.smallInput}
                />
              </View>
            ))}
            <Pressable
              style={[styles.primaryButton, savingBudget && styles.buttonDisabled]}
              onPress={saveCategoryBudgets}
              disabled={savingBudget}
            >
              <Text style={styles.primaryButtonText}>
                {savingBudget ? "Saving..." : "Save Budget Plan"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>What-If Scenario</Text>
            <Text style={styles.controlLabel}>No spend days</Text>
            <View style={styles.chipsRow}>
              {QUICK_DAYS_OPTIONS.map((value) => (
                <Pressable
                  key={value}
                  style={[
                    styles.chip,
                    whatIfNoSpendDays === value && styles.chipSelected,
                  ]}
                  onPress={() => setWhatIfNoSpendDays(value)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      whatIfNoSpendDays === value && styles.chipTextSelected,
                    ]}
                  >
                    {value}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.controlLabel}>Global cut target %</Text>
            <View style={styles.chipsRow}>
              {QUICK_CUT_OPTIONS.map((value) => (
                <Pressable
                  key={value}
                  style={[
                    styles.chip,
                    whatIfGlobalCut === value && styles.chipSelected,
                  ]}
                  onPress={() => setWhatIfGlobalCut(value)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      whatIfGlobalCut === value && styles.chipTextSelected,
                    ]}
                  >
                    {value}%
                  </Text>
                </Pressable>
              ))}
            </View>

            {CATEGORY_KEYS.map((key) => (
              <View key={`cut-${key}`} style={styles.inlineRow}>
                <Text style={styles.inlineLabel}>{key.toUpperCase()} CUT</Text>
                <TextInput
                  value={whatIfCategoryCuts[key]}
                  onChangeText={(value) =>
                    setWhatIfCategoryCuts((prev) => ({ ...prev, [key]: value }))
                  }
                  keyboardType="decimal-pad"
                  style={styles.smallInput}
                  placeholder="0"
                  placeholderTextColor="#6A8797"
                />
              </View>
            ))}

            <Pressable
              style={[styles.primaryButton, runningScenario && styles.buttonDisabled]}
              onPress={runScenario}
              disabled={runningScenario}
            >
              <Text style={styles.primaryButtonText}>
                {runningScenario ? "Simulating..." : "Run Scenario"}
              </Text>
            </Pressable>

            {scenario ? (
              <View style={styles.resultCard}>
                <Text style={styles.resultText}>
                  Baseline: {formatAmount(scenario.baseline_projected_month_end)}
                </Text>
                <Text style={styles.resultText}>
                  With plan: {formatAmount(scenario.projected_with_plan)}
                </Text>
                <Text style={[styles.resultText, { color: colors.success }]}>
                  Savings: {formatAmount(scenario.potential_savings)}
                </Text>
                <Text style={styles.resultHint}>{scenario.scenario_summary}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Savings Goals</Text>
            <TextInput
              value={goalTitle}
              onChangeText={setGoalTitle}
              placeholder="Goal title (Emergency fund)"
              placeholderTextColor="#6A8797"
              style={styles.input}
            />
            <View style={styles.row}>
              <TextInput
                value={goalTarget}
                onChangeText={setGoalTarget}
                keyboardType="decimal-pad"
                placeholder="Target"
                placeholderTextColor="#6A8797"
                style={[styles.input, styles.rowInput]}
              />
              <TextInput
                value={goalCurrent}
                onChangeText={setGoalCurrent}
                keyboardType="decimal-pad"
                placeholder="Current"
                placeholderTextColor="#6A8797"
                style={[styles.input, styles.rowInput]}
              />
            </View>
            <Pressable
              style={[styles.primaryButton, savingGoal && styles.buttonDisabled]}
              onPress={handleCreateGoal}
              disabled={savingGoal}
            >
              <Text style={styles.primaryButtonText}>
                {savingGoal ? "Adding..." : "Add Goal"}
              </Text>
            </Pressable>

            {goals.map((goal) => (
              <View key={goal.id} style={styles.listCard}>
                <Text style={styles.listTitle}>{goal.title}</Text>
                <Text style={styles.listMeta}>
                  {formatAmount(goal.current_amount)} / {formatAmount(goal.target_amount)} ({goal.progress_percentage}%)
                </Text>
                <Text style={styles.listMeta}>
                  Remaining: {formatAmount(goal.remaining_amount)}
                </Text>
                <View style={styles.actionsRow}>
                  <Pressable style={styles.softButton} onPress={() => handleContributeGoal(goal)}>
                    <Text style={styles.softButtonText}>+500</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.softButton, styles.dangerButton]}
                    onPress={() => handleDeleteGoal(goal)}
                  >
                    <Text style={[styles.softButtonText, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Recurring Expenses</Text>
            <TextInput
              value={recMerchant}
              onChangeText={setRecMerchant}
              placeholder="Merchant (Rent, Netflix)"
              placeholderTextColor="#6A8797"
              style={styles.input}
            />
            <View style={styles.row}>
              <TextInput
                value={recAmount}
                onChangeText={setRecAmount}
                keyboardType="decimal-pad"
                placeholder="Amount"
                placeholderTextColor="#6A8797"
                style={[styles.input, styles.rowInput]}
              />
              <TextInput
                value={recInterval}
                onChangeText={setRecInterval}
                keyboardType="number-pad"
                placeholder="Interval"
                placeholderTextColor="#6A8797"
                style={[styles.input, styles.rowInput]}
              />
            </View>
            <View style={styles.chipsRow}>
              {["monthly", "weekly"].map((option) => (
                <Pressable
                  key={option}
                  style={[
                    styles.chip,
                    recFrequency === option && styles.chipSelected,
                  ]}
                  onPress={() => setRecFrequency(option)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      recFrequency === option && styles.chipTextSelected,
                    ]}
                  >
                    {option}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[styles.primaryButton, savingRecurring && styles.buttonDisabled]}
              onPress={handleCreateRecurring}
              disabled={savingRecurring}
            >
              <Text style={styles.primaryButtonText}>
                {savingRecurring ? "Adding..." : "Add Recurring"}
              </Text>
            </Pressable>

            {recurringExpenses.map((item) => (
              <View key={item.id} style={styles.listCard}>
                <Text style={styles.listTitle}>{item.merchant}</Text>
                <Text style={styles.listMeta}>
                  {formatAmount(item.amount)} - every {item.interval} {item.frequency}
                </Text>
                <Text style={styles.listMeta}>
                  Status: {item.active ? "Active" : "Paused"}
                </Text>
                <View style={styles.actionsRow}>
                  <Pressable style={styles.softButton} onPress={() => handleToggleRecurring(item)}>
                    <Text style={styles.softButtonText}>{item.active ? "Pause" : "Resume"}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.softButton, styles.dangerButton]}
                    onPress={() => handleDeleteRecurring(item)}
                  >
                    <Text style={[styles.softButtonText, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>AI Money Coach</Text>
            <View style={styles.chatBox}>
              {chatMessages.slice(-8).map((message, index) => (
                <View
                  key={`${message.role}-${index}`}
                  style={[
                    styles.chatBubble,
                    message.role === "user" ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.chatText,
                      message.role === "user" && { color: colors.textOnAccent },
                    ]}
                  >
                    {message.content}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.row}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Ask about savings, budget, or overspending..."
                placeholderTextColor="#6A8797"
                style={[styles.input, styles.chatInput]}
              />
              <Pressable
                style={[styles.sendButton, sendingChat && styles.buttonDisabled]}
                onPress={() => handleSendChat()}
                disabled={sendingChat}
              >
                <Text style={styles.sendButtonText}>{sendingChat ? "..." : "Send"}</Text>
              </Pressable>
            </View>
            {chatSuggestions.length ? (
              <View style={styles.suggestionWrap}>
                {chatSuggestions.map((item) => (
                  <Pressable
                    key={item}
                    style={styles.suggestionChip}
                    onPress={() => handleSendChat(item)}
                  >
                    <Text style={styles.suggestionText}>{item}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    marginBottom: 9,
  },
  row: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  rowInput: {
    flex: 1,
  },
  inlineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  inlineLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  smallInput: {
    minWidth: 100,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    borderRadius: 10,
    color: colors.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlign: "right",
  },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 2,
  },
  primaryButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  controlLabel: {
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 6,
    fontSize: 12,
    fontWeight: "700",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: "rgba(52,186,216,0.22)",
  },
  chipText: {
    color: colors.textSecondary,
    fontWeight: "700",
    fontSize: 12,
  },
  chipTextSelected: {
    color: colors.textPrimary,
  },
  resultCard: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    borderRadius: 12,
    padding: 10,
  },
  resultText: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 4,
  },
  resultHint: {
    marginTop: 4,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  listCard: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    borderRadius: 12,
    padding: 10,
  },
  listTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 3,
  },
  listMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  softButton: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  softButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 12,
  },
  dangerButton: {
    borderColor: colors.danger,
    backgroundColor: "rgba(255,102,102,0.12)",
  },
  chatBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.cardSoft,
    padding: 8,
    maxHeight: 240,
    marginBottom: 8,
  },
  chatBubble: {
    marginBottom: 6,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: "92%",
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: colors.accent,
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatText: {
    color: colors.textPrimary,
    lineHeight: 18,
    fontSize: 12,
  },
  chatInput: {
    flex: 1,
    marginBottom: 0,
  },
  sendButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
  suggestionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  suggestionChip: {
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "rgba(255,178,71,0.12)",
  },
  suggestionText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: "700",
  },
});
