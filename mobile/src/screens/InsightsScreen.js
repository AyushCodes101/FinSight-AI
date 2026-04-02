import React, { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import AnimatedScreen from "../components/AnimatedScreen";
import ErrorState from "../components/ErrorState";
import InsightCard from "../components/InsightCard";
import LoadingState from "../components/LoadingState";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import { getBudget, getInsights } from "../services/api";
import { CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const getOverspendingTone = (insights, colors) => {
  const utilization = Number(insights?.overspending?.utilization_percentage || 0);
  if (utilization >= 100) {
    return { label: "Critical", color: colors.danger };
  }
  if (utilization >= 80) {
    return { label: "Watch", color: colors.warning };
  }
  return { label: "Healthy", color: colors.success };
};

export default function InsightsScreen() {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const { user } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [insights, setInsights] = useState(null);
  const [monthlySalary, setMonthlySalary] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadInsights = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const [insightData, budgetData] = await Promise.all([
        getInsights(userId),
        getBudget(userId),
      ]);
      setInsights(insightData);
      setMonthlySalary(Number(budgetData?.monthly_limit || 0));
    } catch (requestError) {
      setError(requestError.message || "Unable to load insights.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadInsights();
    }, [loadInsights])
  );

  const overspendingTone = useMemo(() => getOverspendingTone(insights, colors), [insights, colors]);
  const thisMonthSpent = Number(insights?.monthly_spent || 0);
  const thisMonthSavings = monthlySalary - thisMonthSpent;
  const savingsColor = thisMonthSavings >= 0 ? colors.success : colors.danger;

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Generating AI insights..." />
      </ScreenContainer>
    );
  }

  if (error && !insights) {
    return (
      <ScreenContainer>
        <ErrorState message={error} onRetry={() => loadInsights()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadInsights(true)} tintColor={colors.accent} />}
        >
          <Text style={styles.title}>AI Insights</Text>
          <Text style={styles.subtitle}>Spending diagnosis, month trends, and recommendations tuned to your behavior.</Text>

          {error ? <ErrorState message={error} onRetry={() => loadInsights(true)} /> : null}

          <InsightCard title="Snapshot">
            <View style={styles.snapshotRow}>
              <View style={styles.snapshotItem}>
                <Text style={styles.snapshotLabel}>Total Spent</Text>
                <Text style={styles.snapshotValue}>
                  {CURRENCY_SYMBOL} {Number(insights?.total_spent || 0).toFixed(2)}
                </Text>
              </View>
              <View style={styles.snapshotItem}>
                <Text style={styles.snapshotLabel}>This Month</Text>
                <Text style={styles.snapshotValue}>
                  {CURRENCY_SYMBOL} {Number(insights?.monthly_spent || 0).toFixed(2)}
                </Text>
              </View>
            </View>
          </InsightCard>

          <InsightCard title="Spending vs Savings">
            <View style={styles.salaryRow}>
              <Text style={styles.rowLabel}>Total Salary</Text>
              <Text style={styles.rowValue}>
                {CURRENCY_SYMBOL} {monthlySalary.toFixed(2)}
              </Text>
            </View>
            <View style={styles.salaryRow}>
              <Text style={styles.rowLabel}>Spent This Month</Text>
              <Text style={styles.rowValue}>
                {CURRENCY_SYMBOL} {thisMonthSpent.toFixed(2)}
              </Text>
            </View>
            <View style={[styles.salaryRow, styles.salaryRowLast]}>
              <Text style={styles.rowLabel}>Savings This Month</Text>
              <Text style={[styles.rowValue, { color: savingsColor }]}>
                {CURRENCY_SYMBOL} {Math.abs(thisMonthSavings).toFixed(2)}
                {thisMonthSavings < 0 ? " (Over by)" : ""}
              </Text>
            </View>
          </InsightCard>

          <InsightCard title="Overspending Detection">
            <View style={styles.statusRow}>
              <Text style={styles.bodyText}>{insights?.overspending?.message || "No overspending signal available."}</Text>
              <View style={[styles.statusBadge, { backgroundColor: overspendingTone.color }]}>
                <Text style={styles.statusBadgeText}>{overspendingTone.label}</Text>
              </View>
            </View>
            {insights?.overspending ? (
              <Text style={styles.bodyMeta}>
                Utilization: {Number(insights.overspending.utilization_percentage || 0).toFixed(2)}%
              </Text>
            ) : null}
          </InsightCard>

          <InsightCard title="Category Trends">
            {(insights?.category_breakdown || []).map((item) => (
              <View key={item.category} style={styles.row}>
                <Text style={styles.rowLabel}>{item.category.toUpperCase()}</Text>
                <Text style={styles.rowValue}>
                  {CURRENCY_SYMBOL} {Number(item.total).toFixed(2)} ({item.percentage}%)
                </Text>
              </View>
            ))}
            {(insights?.category_breakdown || []).length === 0 ? (
              <Text style={styles.bodyText}>Add more expenses to unlock category trends.</Text>
            ) : null}
          </InsightCard>

          <InsightCard title="Monthly Analysis">
            {(insights?.monthly_trends || []).map((item) => (
              <View key={item.month} style={styles.row}>
                <Text style={styles.rowLabel}>{item.month}</Text>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValue}>
                    {CURRENCY_SYMBOL} {Number(item.total).toFixed(2)}
                  </Text>
                  <Text style={styles.rowHint}>
                    {typeof item.change_percentage === "number"
                      ? `${item.change_percentage}% vs prev`
                      : "Baseline"}
                  </Text>
                </View>
              </View>
            ))}
            {(insights?.monthly_trends || []).length === 0 ? (
              <Text style={styles.bodyText}>Monthly pattern appears after multiple months of data.</Text>
            ) : null}
          </InsightCard>

          <InsightCard title="Recommendations">
            {(insights?.ai_recommendations?.length
              ? insights.ai_recommendations
              : insights?.recommendations || []
            ).map((text, index) => (
              <View key={`${text}-${index}`} style={styles.recommendationRow}>
                <Text style={styles.recommendationBullet}>{index + 1}.</Text>
                <Text style={styles.recommendationText}>{text}</Text>
              </View>
            ))}
            {(insights?.recommendations || []).length === 0 ? (
              <Text style={styles.bodyText}>No recommendation yet. Keep tracking expenses.</Text>
            ) : null}
          </InsightCard>

          <InsightCard title="Summary">
            <Text style={styles.bodyText}>
              {insights?.ai_summary || "No AI summary generated yet."}
            </Text>
            <Text style={styles.bodyMeta}>
              Risk: {(insights?.ai_risk_level || "unknown").toUpperCase()}
            </Text>
          </InsightCard>

          <InsightCard title="Predictive Analysis">
            <Text style={styles.bodyText}>
              Next month estimated spending: {CURRENCY_SYMBOL}{" "}
              {Number(insights?.predictive_analysis?.next_month_estimate || 0).toFixed(2)}
            </Text>
            <Text style={styles.bodyText}>
              Projected month-end spend: {CURRENCY_SYMBOL}{" "}
              {Number(insights?.predictive_analysis?.projected_month_end || 0).toFixed(2)}
            </Text>
            <Text style={styles.bodyMeta}>
              {insights?.predictive_analysis?.rationale || "Forecast data unavailable."}
            </Text>
          </InsightCard>

          <Pressable style={styles.refreshButton} onPress={() => loadInsights(true)}>
            <Text style={styles.refreshButtonText}>Refresh Insights</Text>
          </Pressable>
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
  snapshotRow: {
    flexDirection: "row",
    gap: 12,
  },
  snapshotItem: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    backgroundColor: colors.cardSoft,
  },
  snapshotLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  snapshotValue: {
    marginTop: 6,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
  },
  salaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  salaryRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusBadgeText: {
    color: "#04111E",
    fontWeight: "800",
    fontSize: 11,
  },
  bodyText: {
    color: colors.textSecondary,
    lineHeight: 20,
    flex: 1,
  },
  bodyMeta: {
    marginTop: 8,
    color: colors.accent,
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  rowLabel: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  rowValue: {
    color: colors.textPrimary,
    fontWeight: "700",
    textAlign: "right",
  },
  rowRight: {
    alignItems: "flex-end",
  },
  rowHint: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  recommendationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  recommendationBullet: {
    width: 22,
    color: colors.accent,
    fontWeight: "800",
  },
  recommendationText: {
    flex: 1,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  refreshButton: {
    marginTop: 2,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: colors.accent,
  },
  refreshButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
});
