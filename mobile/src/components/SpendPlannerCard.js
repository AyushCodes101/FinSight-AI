import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import {
  ACCENT,
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  CURRENCY_SYMBOL,
  DANGER,
  SUCCESS,
  TEXT_ON_ACCENT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  WARNING,
} from "../utils/constants";

const NO_SPEND_OPTIONS = [2, 4, 6, 8];
const IMPULSE_CUT_OPTIONS = [5, 10, 15, 20, 30];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const formatAmount = (value) => `${CURRENCY_SYMBOL} ${Number(value || 0).toFixed(2)}`;

const getToneColor = (utilization) => {
  if (utilization >= 100) {
    return DANGER;
  }
  if (utilization >= 85) {
    return WARNING;
  }
  return SUCCESS;
};

export default function SpendPlannerCard({
  monthlyBudget = 0,
  currentSpend = 0,
  projectedMonthEnd = 0,
}) {
  const baselineProjection = useMemo(
    () => Math.max(Number(currentSpend || 0), Number(projectedMonthEnd || 0)),
    [currentSpend, projectedMonthEnd]
  );

  const defaultDailyCap = useMemo(() => {
    const source = monthlyBudget > 0 ? Number(monthlyBudget) : baselineProjection;
    const cap = source ? source / 30 : 350;
    return clamp(Math.round(cap), 100, 2500);
  }, [baselineProjection, monthlyBudget]);

  const [noSpendDays, setNoSpendDays] = useState(4);
  const [impulseCut, setImpulseCut] = useState(15);
  const [dailyCap, setDailyCap] = useState(defaultDailyCap);

  useEffect(() => {
    setDailyCap(defaultDailyCap);
  }, [defaultDailyCap]);

  const planStats = useMemo(() => {
    const discretionaryPool = baselineProjection * 0.45;
    const impulseSavings = discretionaryPool * (impulseCut / 100);
    const noSpendSavings = noSpendDays * dailyCap * 0.65;
    const maxFutureSpend = Math.max(0, baselineProjection - Number(currentSpend || 0));
    const potentialSavings = Math.min(maxFutureSpend, impulseSavings + noSpendSavings);
    const projectedWithPlan = Math.max(
      Number(currentSpend || 0),
      baselineProjection - potentialSavings
    );
    const budgetTarget =
      Number(monthlyBudget || 0) > 0 ? Number(monthlyBudget) : baselineProjection;
    const utilization = budgetTarget ? (projectedWithPlan / budgetTarget) * 100 : 0;
    const savingsVsBudget = budgetTarget - projectedWithPlan;

    return {
      potentialSavings,
      projectedWithPlan,
      budgetTarget,
      utilization,
      savingsVsBudget,
    };
  }, [baselineProjection, currentSpend, dailyCap, impulseCut, monthlyBudget, noSpendDays]);

  const toneColor = getToneColor(planStats.utilization);
  const fillProgress = Math.max(0, Math.min(1, planStats.utilization / 100));
  const progressValue = useRef(new Animated.Value(fillProgress)).current;

  useEffect(() => {
    Animated.timing(progressValue, {
      toValue: fillProgress,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [fillProgress, progressValue]);

  const progressWidth = progressValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Smart Spend Planner</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Interactive</Text>
        </View>
      </View>

      <Text style={styles.subtitle}>
        Tune your monthly plan and preview how behavior changes impact month-end spending.
      </Text>

      <View style={styles.metricsRow}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>With Plan</Text>
          <Text style={styles.metricValue}>{formatAmount(planStats.projectedWithPlan)}</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Potential Savings</Text>
          <Text style={styles.metricValue}>{formatAmount(planStats.potentialSavings)}</Text>
        </View>
      </View>

      <Text style={styles.controlLabel}>No-spend days this month</Text>
      <View style={styles.chipRow}>
        {NO_SPEND_OPTIONS.map((option) => {
          const selected = option === noSpendDays;
          return (
            <Pressable
              key={option}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => setNoSpendDays(option)}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {option} days
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.controlLabel}>Impulse spending cut target</Text>
      <View style={styles.chipRow}>
        {IMPULSE_CUT_OPTIONS.map((option) => {
          const selected = option === impulseCut;
          return (
            <Pressable
              key={option}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => setImpulseCut(option)}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {option}%
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.controlLabel}>Daily spending cap</Text>
      <View style={styles.stepperRow}>
        <Pressable
          style={styles.stepperButton}
          onPress={() => setDailyCap((prev) => clamp(prev - 50, 100, 2500))}
        >
          <Text style={styles.stepperButtonText}>-</Text>
        </Pressable>
        <Text style={styles.stepperValue}>{formatAmount(dailyCap)}</Text>
        <Pressable
          style={styles.stepperButton}
          onPress={() => setDailyCap((prev) => clamp(prev + 50, 100, 2500))}
        >
          <Text style={styles.stepperButtonText}>+</Text>
        </Pressable>
      </View>

      <View style={styles.budgetHealthWrap}>
        <View style={styles.rowBetween}>
          <Text style={styles.healthTitle}>Projected Budget Utilization</Text>
          <Text style={[styles.healthPercent, { color: toneColor }]}>
            {planStats.utilization.toFixed(1)}%
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[styles.progressFill, { width: progressWidth, backgroundColor: toneColor }]}
          />
        </View>
        <Text style={styles.healthHint}>
          {planStats.savingsVsBudget >= 0
            ? `On track to finish ${formatAmount(planStats.savingsVsBudget)} under budget.`
            : `Likely to overshoot by ${formatAmount(Math.abs(planStats.savingsVsBudget))}.`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CARD_BACKGROUND,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: ACCENT,
  },
  badgeText: {
    color: TEXT_ON_ACCENT,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 12,
    color: TEXT_SECONDARY,
    lineHeight: 19,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  metricItem: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 11,
    backgroundColor: CARD_BACKGROUND_SOFT,
    padding: 10,
  },
  metricLabel: {
    color: TEXT_SECONDARY,
    fontSize: 12,
  },
  metricValue: {
    marginTop: 4,
    color: TEXT_PRIMARY,
    fontSize: 15,
    fontWeight: "800",
  },
  controlLabel: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipSelected: {
    borderColor: ACCENT,
    backgroundColor: "rgba(91,60,248,0.22)",
  },
  chipText: {
    color: TEXT_SECONDARY,
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextSelected: {
    color: TEXT_PRIMARY,
  },
  stepperRow: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CARD_BACKGROUND,
  },
  stepperButtonText: {
    color: TEXT_PRIMARY,
    fontSize: 21,
    marginTop: -1,
    fontWeight: "700",
  },
  stepperValue: {
    color: TEXT_PRIMARY,
    fontSize: 15,
    fontWeight: "800",
  },
  budgetHealthWrap: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    backgroundColor: CARD_BACKGROUND_SOFT,
    padding: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  healthTitle: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    fontSize: 13,
  },
  healthPercent: {
    fontWeight: "800",
  },
  progressTrack: {
    marginTop: 8,
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "#101728",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  healthHint: {
    marginTop: 8,
    color: TEXT_SECONDARY,
    fontSize: 12,
    lineHeight: 18,
  },
});
