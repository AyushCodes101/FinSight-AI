import React from "react";
import { SafeAreaView, StyleSheet, View } from "react-native";

import { useAppTheme } from "../context/ThemeContext";

export default function ScreenContainer({ children, style }) {
  const { colors, isDark } = useAppTheme();
  
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: isDark ? "#04050B" : colors.backgroundAlt }]}>
      <View pointerEvents="none" style={[styles.baseLayer, { backgroundColor: colors.background }]} />
      <View pointerEvents="none" style={[styles.meshTopLeft, { backgroundColor: colors.accentSoft }]} />
      <View pointerEvents="none" style={[styles.meshTopRight, { backgroundColor: "rgba(32,210,168,0.22)" }]} />
      <View pointerEvents="none" style={[styles.meshCenter, { backgroundColor: "rgba(11,114,153,0.24)" }]} />
      <View pointerEvents="none" style={[styles.meshBottomLeft, { backgroundColor: "rgba(255,178,71,0.20)" }]} />
      <View pointerEvents="none" style={[styles.meshBottomRight, { backgroundColor: "rgba(28,155,194,0.20)" }]} />
      <View pointerEvents="none" style={[styles.lightBeamOne, { backgroundColor: colors.accentSoft }]} />
      <View pointerEvents="none" style={[styles.lightBeamTwo, { backgroundColor: "rgba(255,178,71,0.10)" }]} />
      <View pointerEvents="none" style={styles.ringOne} />
      <View pointerEvents="none" style={styles.ringTwo} />
      <View pointerEvents="none" style={styles.ringThree} />
      <View pointerEvents="none" style={[styles.vignetteTop, { backgroundColor: colors.backgroundAlt }]} />
      <View pointerEvents="none" style={[styles.vignetteBottom, { backgroundColor: isDark ? "#02030A" : colors.card }]} />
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
  },
  meshTopLeft: {
    position: "absolute",
    width: 330,
    height: 330,
    borderRadius: 230,
    top: -150,
    left: -90,
  },
  meshTopRight: {
    position: "absolute",
    width: 290,
    height: 290,
    borderRadius: 200,
    backgroundColor: "rgba(32,210,168,0.22)",
    top: -120,
    right: -80,
  },
  meshCenter: {
    position: "absolute",
    width: 460,
    height: 460,
    borderRadius: 300,
    backgroundColor: "rgba(11,114,153,0.24)",
    top: "22%",
    left: -130,
  },
  meshBottomLeft: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 220,
    backgroundColor: "rgba(255,178,71,0.20)",
    bottom: -130,
    left: -70,
  },
  meshBottomRight: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 240,
    backgroundColor: "rgba(28,155,194,0.20)",
    bottom: -170,
    right: -130,
  },
  lightBeamOne: {
    position: "absolute",
    width: "155%",
    height: 200,
    top: "25%",
    left: "-28%",
    transform: [{ rotate: "-18deg" }],
  },
  lightBeamTwo: {
    position: "absolute",
    width: "145%",
    height: 160,
    backgroundColor: "rgba(255,178,71,0.10)",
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
    borderColor: "rgba(179,226,245,0.18)",
    top: -180,
    left: -170,
  },
  ringTwo: {
    position: "absolute",
    width: 510,
    height: 510,
    borderRadius: 300,
    borderWidth: 1,
    borderColor: "rgba(137,242,196,0.15)",
    bottom: -250,
    right: -230,
  },
  ringThree: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 240,
    borderWidth: 1,
    borderColor: "rgba(255,178,71,0.16)",
    top: "36%",
    right: -120,
  },
  vignetteTop: {
    position: "absolute",
    top: -20,
    left: 0,
    right: 0,
    height: 280,
    opacity: 0.58,
  },
  vignetteBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -20,
    height: 310,
    opacity: 0.85,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
