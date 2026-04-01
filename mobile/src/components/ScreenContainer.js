import React from "react";
import { SafeAreaView, StyleSheet, View } from "react-native";

import { SCREEN_BACKGROUND, SCREEN_BACKGROUND_ALT } from "../utils/constants";

export default function ScreenContainer({ children, style }) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View pointerEvents="none" style={styles.blobOne} />
      <View pointerEvents="none" style={styles.blobTwo} />
      <View pointerEvents="none" style={styles.ringOne} />
      <View pointerEvents="none" style={styles.ringTwo} />
      <View pointerEvents="none" style={styles.topGlow} />
      <View style={[styles.container, style]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: SCREEN_BACKGROUND,
  },
  blobOne: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 160,
    backgroundColor: "#3520A6",
    opacity: 0.18,
    top: -80,
    right: -40,
  },
  blobTwo: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 140,
    backgroundColor: "#4D31C8",
    opacity: 0.14,
    bottom: -90,
    left: -70,
  },
  ringOne: {
    position: "absolute",
    width: 380,
    height: 380,
    borderRadius: 260,
    borderWidth: 1,
    borderColor: "rgba(156,148,210,0.14)",
    top: -160,
    left: -160,
  },
  ringTwo: {
    position: "absolute",
    width: 420,
    height: 420,
    borderRadius: 300,
    borderWidth: 1,
    borderColor: "rgba(156,148,210,0.10)",
    bottom: -210,
    right: -190,
  },
  topGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 220,
    backgroundColor: SCREEN_BACKGROUND_ALT,
    opacity: 0.86,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
