import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { useAppTheme } from "../../context/ThemeContext";

export default function AuthField({ label, style, ...props }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, style]}
        placeholderTextColor={colors.textMuted}
        {...props}
      />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 12,
    marginBottom: 6,
    fontWeight: "600",
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
