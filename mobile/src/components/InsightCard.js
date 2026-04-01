import React from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

export default function InsightCard({ title, children }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {typeof children === "string" ? <Text style={styles.body}>{children}</Text> : children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  title: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  body: {
    color: TEXT_SECONDARY,
    lineHeight: 20,
    backgroundColor: CARD_BACKGROUND_SOFT,
    borderRadius: 10,
    padding: 10,
  },
});
