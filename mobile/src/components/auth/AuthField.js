import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND_SOFT,
  TEXT_MUTED,
  TEXT_PRIMARY,
} from "../../utils/constants";

export default function AuthField({ label, style, ...props }) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, style]}
        placeholderTextColor={TEXT_MUTED}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    color: TEXT_PRIMARY,
    fontSize: 12,
    marginBottom: 6,
    fontWeight: "600",
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    color: TEXT_PRIMARY,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
