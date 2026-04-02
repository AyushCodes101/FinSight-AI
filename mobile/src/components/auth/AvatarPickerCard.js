import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../../context/ThemeContext";

export default function AvatarPickerCard({ avatarUri, onPick, onClear, disabled = false }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Profile Photo (optional)</Text>
      <View style={styles.row}>
        <Pressable
          style={[styles.avatar, disabled && styles.disabled]}
          onPress={onPick}
          disabled={disabled}
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <Ionicons name="person-add-outline" size={20} color={colors.textSecondary} />
          )}
        </Pressable>
        <View style={styles.actionColumn}>
          <Pressable
            style={[styles.pickButton, disabled && styles.disabled]}
            onPress={onPick}
            disabled={disabled}
          >
            <Text style={styles.pickButtonText}>
              {avatarUri ? "Change Photo" : "Upload Photo"}
            </Text>
          </Pressable>
          {avatarUri ? (
            <Pressable style={styles.clearButton} onPress={onClear} disabled={disabled}>
              <Text style={styles.clearButtonText}>Remove</Text>
            </Pressable>
          ) : (
            <Text style={styles.hint}>Used in dashboard header and profile card.</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 12,
    marginBottom: 8,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  actionColumn: {
    flex: 1,
    gap: 6,
  },
  pickButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    paddingVertical: 9,
    alignItems: "center",
  },
  pickButtonText: {
    color: colors.accent,
    fontWeight: "700",
    fontSize: 12,
  },
  clearButton: {
    alignItems: "flex-start",
    paddingHorizontal: 2,
  },
  clearButtonText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  disabled: {
    opacity: 0.6,
  },
});
