import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND,
  CATEGORY_COLORS,
  CURRENCY_SYMBOL,
  DANGER,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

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

const styles = StyleSheet.create({
  container: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  leftSection: {
    flex: 1,
    marginRight: 12,
  },
  merchant: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  dateText: {
    color: TEXT_SECONDARY,
    fontSize: 12,
  },
  rightSection: {
    alignItems: "flex-end",
    gap: 6,
  },
  amount: {
    color: TEXT_PRIMARY,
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
    borderColor: DANGER,
    backgroundColor: "rgba(255,107,107,0.14)",
  },
  deletePillDisabled: {
    opacity: 0.6,
  },
  deleteText: {
    color: DANGER,
    fontSize: 10,
    fontWeight: "800",
  },
});

