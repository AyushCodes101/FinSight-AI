import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ACCENT, TEXT_SECONDARY } from "../utils/constants";

export default function LoadingState({ message = "Loading..." }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={ACCENT} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  message: {
    marginTop: 12,
    fontSize: 14,
    color: TEXT_SECONDARY,
  },
});
