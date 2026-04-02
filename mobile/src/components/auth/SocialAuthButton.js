import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { useAppTheme } from "../../context/ThemeContext";

export default function SocialAuthButton({
  icon,
  label,
  disabled = false,
  onPress,
}) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <Pressable
      style={[styles.button, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
    >
      {icon}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const getStyles = (colors) => StyleSheet.create({
  button: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.cardSoft,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    color: colors.textPrimary,
    fontWeight: "600",
    fontSize: 12,
  },
});

