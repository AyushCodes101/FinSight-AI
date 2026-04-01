import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

export default function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  buttonLabel = "Try Again",
}) {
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

const styles = StyleSheet.create({
  container: {
    margin: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND,
    padding: 18,
    alignItems: "center",
    gap: 10,
  },
  title: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
  },
  message: {
    color: TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 20,
  },
  button: {
    marginTop: 4,
    borderRadius: 10,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderColor: BORDER_COLOR,
    borderWidth: 1,
  },
  buttonText: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
  },
});
