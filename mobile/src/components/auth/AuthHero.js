import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../../context/ThemeContext";

export default function AuthHero({ title, subtitle }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <View style={styles.heroCard}>
      <View pointerEvents="none" style={styles.heroGlow} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  heroCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    paddingHorizontal: 24,
    paddingVertical: 26,
    backgroundColor: colors.cardSoft,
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
    color: colors.textPrimary,
    fontSize: 33,
    fontWeight: "800",
    lineHeight: 37,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
});

