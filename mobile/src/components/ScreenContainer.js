import React from "react";
import { SafeAreaView, StyleSheet, View } from "react-native";

import { SCREEN_BACKGROUND, SCREEN_BACKGROUND_ALT } from "../utils/constants";

export default function ScreenContainer({ children, style }) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View pointerEvents="none" style={styles.baseLayer} />
      <View pointerEvents="none" style={styles.meshTopLeft} />
      <View pointerEvents="none" style={styles.meshTopRight} />
      <View pointerEvents="none" style={styles.meshCenter} />
      <View pointerEvents="none" style={styles.meshBottomLeft} />
      <View pointerEvents="none" style={styles.meshBottomRight} />
      <View pointerEvents="none" style={styles.lightBeamOne} />
      <View pointerEvents="none" style={styles.lightBeamTwo} />
      <View pointerEvents="none" style={styles.ringOne} />
      <View pointerEvents="none" style={styles.ringTwo} />
      <View pointerEvents="none" style={styles.ringThree} />
      <View pointerEvents="none" style={styles.vignetteTop} />
      <View pointerEvents="none" style={styles.vignetteBottom} />
      <View style={[styles.container, style]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#04050B",
  },
  baseLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: SCREEN_BACKGROUND,
  },
  meshTopLeft: {
    position: "absolute",
    width: 330,
    height: 330,
    borderRadius: 230,
    backgroundColor: "rgba(117,83,255,0.26)",
    top: -150,
    left: -90,
  },
  meshTopRight: {
    position: "absolute",
    width: 290,
    height: 290,
    borderRadius: 200,
    backgroundColor: "rgba(55,126,255,0.18)",
    top: -120,
    right: -80,
  },
  meshCenter: {
    position: "absolute",
    width: 460,
    height: 460,
    borderRadius: 300,
    backgroundColor: "rgba(50,30,145,0.22)",
    top: "22%",
    left: -130,
  },
  meshBottomLeft: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 220,
    backgroundColor: "rgba(104,22,201,0.22)",
    bottom: -130,
    left: -70,
  },
  meshBottomRight: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 240,
    backgroundColor: "rgba(37,81,201,0.18)",
    bottom: -170,
    right: -130,
  },
  lightBeamOne: {
    position: "absolute",
    width: "155%",
    height: 200,
    backgroundColor: "rgba(150,130,255,0.08)",
    top: "25%",
    left: "-28%",
    transform: [{ rotate: "-18deg" }],
  },
  lightBeamTwo: {
    position: "absolute",
    width: "145%",
    height: 160,
    backgroundColor: "rgba(84,132,255,0.08)",
    top: "57%",
    left: "-24%",
    transform: [{ rotate: "12deg" }],
  },
  ringOne: {
    position: "absolute",
    width: 430,
    height: 430,
    borderRadius: 260,
    borderWidth: 1,
    borderColor: "rgba(187,181,236,0.15)",
    top: -180,
    left: -170,
  },
  ringTwo: {
    position: "absolute",
    width: 510,
    height: 510,
    borderRadius: 300,
    borderWidth: 1,
    borderColor: "rgba(164,160,226,0.11)",
    bottom: -250,
    right: -230,
  },
  ringThree: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 240,
    borderWidth: 1,
    borderColor: "rgba(124,166,255,0.12)",
    top: "36%",
    right: -120,
  },
  vignetteTop: {
    position: "absolute",
    top: -20,
    left: 0,
    right: 0,
    height: 280,
    backgroundColor: SCREEN_BACKGROUND_ALT,
    opacity: 0.58,
  },
  vignetteBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -20,
    height: 310,
    backgroundColor: "#02030A",
    opacity: 0.72,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
