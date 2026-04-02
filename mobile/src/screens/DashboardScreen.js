import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import AnimatedScreen from "../components/AnimatedScreen";
import ChartComponent from "../components/ChartComponent";
import ErrorState from "../components/ErrorState";
import ExpenseCard from "../components/ExpenseCard";
import LoadingState from "../components/LoadingState";
import ScreenContainer from "../components/ScreenContainer";
import SpendPlannerCard from "../components/SpendPlannerCard";
import { useAuth } from "../context/AuthContext";
import {
  deleteExpense,
  getExpenses,
  getInsights,
} from "../services/api";
import { CATEGORY_COLORS, CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const categoryLabel = {
  food: "Food",
  travel: "Travel",
  shopping: "Shopping",
  bills: "Bills",
  others: "Others",
};

const getUtilizationColor = (value, colors) => {
  if (value >= 100) {
    return colors.danger;
  }
  if (value >= 80) {
    return colors.warning;
  }
  return colors.success;
};

export default function DashboardScreen({ navigation }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const { user } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [expenses, setExpenses] = useState([]);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [deletingExpenseId, setDeletingExpenseId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchText, setSearchText] = useState("");

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const [expenseData, insightData] = await Promise.all([
          getExpenses(userId),
          getInsights(userId),
        ]);
        setExpenses(expenseData.expenses || []);
        setInsights(insightData);
      } catch (requestError) {
        setError(
          `${requestError.message || "Unable to fetch expenses."}\nStart backend and confirm reachable API URL.`
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId]
  );

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleDeleteExpense = (expense) => {
    Alert.alert(
      "Delete Expense",
      `Delete ${expense.merchant} expense of ${CURRENCY_SYMBOL} ${Number(expense.amount).toFixed(2)}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingExpenseId(expense.id);
            try {
              await deleteExpense(expense.id, userId);
              setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
              const refreshedInsights = await getInsights(userId);
              setInsights(refreshedInsights);
            } catch (deleteError) {
              Alert.alert("Delete Failed", deleteError.message || "Unable to delete expense.");
            } finally {
              setDeletingExpenseId("");
            }
          },
        },
      ]
    );
  };

  const totalSpending = useMemo(
    () => expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [expenses]
  );

  const availableCategories = useMemo(
    () => [
      "all",
      ...Object.keys(categoryLabel).filter((key) =>
        expenses.some((item) => item.category === key)
      ),
    ],
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const categoryMatch =
        selectedCategory === "all" || expense.category === selectedCategory;
      const textMatch =
        !searchText.trim() ||
        expense.merchant?.toLowerCase().includes(searchText.trim().toLowerCase());
      return categoryMatch && textMatch;
    });
  }, [expenses, searchText, selectedCategory]);

  const chartData = useMemo(() => {
    const grouped = expenses.reduce((acc, expense) => {
      const category = expense.category || "others";
      acc[category] = (acc[category] || 0) + Number(expense.amount || 0);
      return acc;
    }, {});

    return Object.entries(grouped).map(([category, total]) => ({
      name: categoryLabel[category] || "Others",
      population: Number(total.toFixed(2)),
      color: CATEGORY_COLORS[category] || CATEGORY_COLORS.others,
      legendFontColor: "#8EA3BD",
      legendFontSize: 12,
    }));
  }, [expenses]);

  const utilization = Number(insights?.overspending?.utilization_percentage || 0);
  const utilizationColor = getUtilizationColor(utilization, colors);
  const progressWidth = `${Math.min(100, utilization)}%`;
  const prediction = insights?.predictive_analysis;

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Preparing your dashboard..." />
      </ScreenContainer>
    );
  }

  if (error && expenses.length === 0) {
    return (
      <ScreenContainer>
        <AnimatedScreen>
          <ErrorState message={error} onRetry={() => loadDashboard()} />
        </AnimatedScreen>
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
              onRefresh={() => loadDashboard(true)}
              tintColor={colors.accent}
            />
          }
        >
          <View style={styles.pageHeader}>
            <View style={styles.avatarWrap}>
              {user?.avatar_data_uri ? (
                <Image source={{ uri: user.avatar_data_uri }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarFallback}>
                  {(user?.display_name?.trim()?.[0] || "F").toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.pageHeaderText}>
              <Text style={styles.pageTitle}>FinSight AI</Text>
              <Text style={styles.pageSubtitle}>
                Welcome {user?.display_name || "back"}, here is your financial control center.
              </Text>
            </View>
          </View>

          <SpendPlannerCard
            monthlyBudget={Number(insights?.overspending?.monthly_budget || 0)}
            currentSpend={totalSpending}
            projectedMonthEnd={Number(prediction?.projected_month_end || 0)}
          />

          <View style={styles.actionRow}>
            <Pressable
              style={[styles.actionButton, styles.primaryAction]}
              onPress={() => navigation.navigate("AddExpense")}
            >
              <Text style={styles.primaryActionText}>Add Expense</Text>
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.secondaryAction]}
              onPress={() => navigation.navigate("Insights")}
            >
              <Text style={styles.secondaryActionText}>AI Insights</Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Spending</Text>
              <Text style={styles.statValue}>
                {CURRENCY_SYMBOL} {totalSpending.toFixed(2)}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Transactions</Text>
              <Text style={styles.statValue}>{expenses.length}</Text>
            </View>
          </View>

          <View style={styles.budgetCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.budgetTitle}>Monthly Budget Health</Text>
              <Text style={[styles.budgetPercent, { color: utilizationColor }]}>
                {utilization.toFixed(1)}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: progressWidth, backgroundColor: utilizationColor },
                ]}
              />
            </View>
            <Text style={styles.budgetHint}>
              {insights?.overspending?.message ||
                "Add transactions to unlock budget monitoring."}
            </Text>
          </View>

          <View style={styles.predictionCard}>
            <Text style={styles.predictionTitle}>Predictive Spending</Text>
            <Text style={styles.predictionText}>
              Next month estimate: {CURRENCY_SYMBOL}{" "}
              {Number(prediction?.next_month_estimate || 0).toFixed(2)}
            </Text>
            <Text style={styles.predictionText}>
              Projected month-end: {CURRENCY_SYMBOL}{" "}
              {Number(prediction?.projected_month_end || 0).toFixed(2)}
            </Text>
            <Text style={styles.predictionHint}>
              {prediction?.rationale || "Keep adding expenses for better forecasting."}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Category Breakdown</Text>
          <ChartComponent data={chartData} />

          <View style={styles.aiCard}>
            <Text style={styles.aiTitle}>Summary</Text>
            <Text style={styles.aiSummary}>
              {insights?.ai_summary || "No AI summary generated yet."}
            </Text>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Expenses</Text>
            <Pressable onPress={() => navigation.navigate("Profile")}>
              <Text style={styles.sectionLink}>Profile</Text>
            </Pressable>
          </View>

          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search merchant"
            placeholderTextColor="#6D849F"
            style={styles.searchInput}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {availableCategories.map((category) => {
              const selected = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  style={[styles.filterChip, selected && styles.filterChipSelected]}
                  onPress={() => setSelectedCategory(category)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selected && styles.filterChipTextSelected,
                    ]}
                  >
                    {category === "all" ? "All" : categoryLabel[category]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {error ? <ErrorState message={error} onRetry={() => loadDashboard(true)} /> : null}

          {filteredExpenses.slice(0, 12).map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              onDelete={handleDeleteExpense}
              deleting={deletingExpenseId === expense.id}
            />
          ))}

          {filteredExpenses.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                No transactions match your current filter. Try switching category or search text.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  avatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarFallback: {
    color: colors.textPrimary,
    fontWeight: "800",
    fontSize: 18,
  },
  pageHeaderText: {
    flex: 1,
  },
  pageTitle: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  pageSubtitle: {
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  primaryAction: {
    backgroundColor: colors.accent,
  },
  primaryActionText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
  secondaryAction: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
  },
  secondaryActionText: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  statValue: {
    marginTop: 6,
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: "800",
  },
  budgetCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  budgetTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 15,
  },
  budgetPercent: {
    fontWeight: "800",
    fontSize: 16,
  },
  progressTrack: {
    marginTop: 10,
    height: 9,
    borderRadius: 999,
    backgroundColor: colors.cardSoft,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  budgetHint: {
    marginTop: 10,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  predictionCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 14,
  },
  predictionTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 8,
  },
  predictionText: {
    color: colors.textPrimary,
    marginBottom: 4,
    fontWeight: "600",
  },
  predictionHint: {
    marginTop: 6,
    color: colors.textSecondary,
    lineHeight: 18,
    fontSize: 12,
  },
  aiCard: {
    marginTop: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 14,
  },
  aiTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  aiSummary: {
    marginTop: 8,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  sectionHeader: {
    marginTop: 16,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    marginTop: 16,
    marginBottom: 8,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  sectionLink: {
    color: colors.accent,
    fontWeight: "700",
  },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.card,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  filterRow: {
    paddingVertical: 4,
    gap: 8,
    marginBottom: 6,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterChipText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  filterChipTextSelected: {
    color: colors.textOnAccent,
  },
  emptyState: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
