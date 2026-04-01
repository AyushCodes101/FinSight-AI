import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND_SOFT,
  TEXT_PRIMARY,
} from "../../utils/constants";

export default function SocialAuthButton({
  icon,
  label,
  disabled = false,
  onPress,
}) {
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

const styles = StyleSheet.create({
  button: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    backgroundColor: CARD_BACKGROUND_SOFT,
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
    color: TEXT_PRIMARY,
    fontWeight: "600",
    fontSize: 12,
  },
});

