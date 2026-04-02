import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../context/ThemeContext";

export default function InsightCard({ title, children }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {typeof children === "string" ? <Text style={styles.body}>{children}</Text> : children}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  body: {
    color: colors.textSecondary,
    lineHeight: 20,
    backgroundColor: colors.cardSoft,
    borderRadius: 10,
    padding: 10,
  },
});
