import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CATEGORY_COLORS, CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const formatDate = (dateString) => {
  try {
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Unknown date";
  }
};

export default function ExpenseCard({ expense, onDelete, deleting }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const category = expense.category || "others";
  const amount = Number(expense.amount || 0);

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <Text style={styles.merchant}>{expense.merchant}</Text>
        <Text style={styles.dateText}>{formatDate(expense.expense_date || expense.created_at)}</Text>
      </View>

      <View style={styles.rightSection}>
        <Text style={styles.amount}>
          {CURRENCY_SYMBOL} {amount.toFixed(2)}
        </Text>
        <View style={styles.row}>
          <View style={[styles.categoryPill, { backgroundColor: CATEGORY_COLORS[category] || CATEGORY_COLORS.others }]}>
            <Text style={styles.categoryText}>{category.toUpperCase()}</Text>
          </View>
          {onDelete ? (
            <Pressable
              style={[styles.deletePill, deleting && styles.deletePillDisabled]}
              onPress={() => onDelete(expense)}
              disabled={Boolean(deleting)}
            >
              <Text style={styles.deleteText}>{deleting ? "..." : "Delete"}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  leftSection: {
    flex: 1,
    marginRight: 12,
  },
  merchant: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  dateText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  rightSection: {
    alignItems: "flex-end",
    gap: 6,
  },
  amount: {
    color: colors.textPrimary,
    fontWeight: "800",
    fontSize: 15,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  categoryPill: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryText: {
    color: "#04111E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  deletePill: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: "rgba(255,107,107,0.14)",
  },
  deletePillDisabled: {
    opacity: 0.6,
  },
  deleteText: {
    color: colors.danger,
    fontSize: 10,
    fontWeight: "800",
  },
});

