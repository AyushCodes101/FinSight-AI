import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../context/ThemeContext";
import ScreenContainer from "../components/ScreenContainer";

export default function SettingsScreen() {
  const { colors, themePreference, changeTheme } = useAppTheme();

  return (
    <ScreenContainer>
      <View style={styles.container}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Appearance</Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {["system", "light", "dark"].map((mode) => {
            const isSelected = themePreference === mode;
            return (
              <Pressable
                key={mode}
                style={[
                  styles.optionRow,
                  { borderBottomColor: colors.border },
                  isSelected && { backgroundColor: colors.accentSoft },
                ]}
                onPress={() => changeTheme(mode)}
              >
                <Text style={[styles.optionText, { color: isSelected ? colors.accent : colors.textPrimary }]}>
                  {mode.charAt(0).toUpperCase() + mode.slice(1)} Mode
                </Text>
                {isSelected && <Text style={{ color: colors.accent, fontWeight: "bold" }}>✓</Text>}
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginTop: 24 }]}>Other Settings</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable style={[styles.optionRow, { borderBottomWidth: 0 }]}>
            <Text style={[styles.optionText, { color: colors.textSecondary }]}>Notifications (Coming Soon)</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  optionText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
