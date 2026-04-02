import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../context/ThemeContext";

export default function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  buttonLabel = "Try Again",
}) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable style={styles.button} onPress={onRetry}>
          <Text style={styles.buttonText}>{buttonLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: {
    margin: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 18,
    alignItems: "center",
    gap: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  message: {
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  button: {
    marginTop: 4,
    borderRadius: 10,
    backgroundColor: colors.cardSoft,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderColor: colors.border,
    borderWidth: 1,
  },
  buttonText: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
});
