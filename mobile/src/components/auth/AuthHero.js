import React from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  BORDER_COLOR,
  CARD_BACKGROUND_SOFT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../../utils/constants";

export default function AuthHero({ title, subtitle }) {
  return (
    <View style={styles.heroCard}>
      <View pointerEvents="none" style={styles.heroGlow} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    overflow: "hidden",
    paddingHorizontal: 24,
    paddingVertical: 26,
    backgroundColor: CARD_BACKGROUND_SOFT,
    alignItems: "center",
    marginBottom: 14,
  },
  heroGlow: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 160,
    backgroundColor: "#3D299F",
    opacity: 0.38,
    top: -170,
    right: -70,
  },
  title: {
    color: TEXT_PRIMARY,
    fontSize: 33,
    fontWeight: "800",
    lineHeight: 37,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    color: TEXT_SECONDARY,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
});

