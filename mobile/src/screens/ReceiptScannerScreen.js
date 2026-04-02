import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import AnimatedScreen from "../components/AnimatedScreen";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import { addExpense, extractReceipt } from "../services/api";
import { CURRENCY_SYMBOL } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const getFallbackMerchant = (lines = []) => {
  const raw = lines.find((line) => typeof line === "string" && line.trim().length > 2);
  return raw ? raw.trim() : "Receipt Merchant";
};

export default function ReceiptScannerScreen({ navigation }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const { user } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [selectedAsset, setSelectedAsset] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);
  const [error, setError] = useState("");

  const suggestedAmount = Number(ocrResult?.amount_guess || 0);
  const suggestedMerchant = useMemo(
    () => ocrResult?.merchant_guess || getFallbackMerchant(ocrResult?.lines || []),
    [ocrResult]
  );

  const runOcrPipeline = async (asset) => {
    setError("");
    setScanning(true);
    try {
      const response = await extractReceipt(asset);
      setOcrResult(response);
    } catch (requestError) {
      setError(requestError.message || "Unable to scan receipt.");
      setOcrResult(null);
    } finally {
      setScanning(false);
    }
  };

  const launchPicker = async (mode) => {
    setError("");
    try {
      const permission =
        mode === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert("Permission Required", "Please grant access to continue.");
        return;
      }

      const action =
        mode === "camera"
          ? ImagePicker.launchCameraAsync
          : ImagePicker.launchImageLibraryAsync;
      const result = await action({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: true,
        ...(mode === "gallery" && Platform.OS === "android" ? { legacy: true } : {}),
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];
      setSelectedAsset(asset);
      await runOcrPipeline(asset);
    } catch (pickerError) {
      setError(pickerError.message || "Could not access image picker.");
    }
  };

  const routeToAddExpense = () => {
    navigation.navigate("AddExpense", {
      prefillAmount: suggestedAmount > 0 ? String(suggestedAmount) : "",
      prefillMerchant: suggestedMerchant,
    });
  };

  const saveReceiptAsExpense = async () => {
    if (!suggestedAmount || suggestedAmount <= 0) {
      Alert.alert("Amount Missing", "OCR did not detect an amount. Try another receipt.");
      return;
    }

    setSavingExpense(true);
    try {
      await addExpense({
        user_id: userId,
        amount: suggestedAmount,
        merchant: suggestedMerchant,
      });
      Alert.alert("Saved", "Receipt expense added successfully.");
    } catch (saveError) {
      Alert.alert("Save Failed", saveError.message || "Could not save receipt expense.");
    } finally {
      setSavingExpense(false);
    }
  };

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Receipt Reader</Text>
          <Text style={styles.subtitle}>
            Scan bills and receipts, extract amount with OCR, then add directly to expenses.
          </Text>

          <View style={styles.actionRow}>
            <Pressable style={styles.actionButton} onPress={() => launchPicker("camera")}>
              <Ionicons name="camera-outline" size={18} color={colors.textPrimary} />
              <Text style={styles.actionButtonText}>Camera</Text>
            </Pressable>
            <Pressable style={styles.actionButton} onPress={() => launchPicker("gallery")}>
              <Ionicons name="images-outline" size={18} color={colors.textPrimary} />
              <Text style={styles.actionButtonText}>Gallery</Text>
            </Pressable>
          </View>

          <View style={styles.previewCard}>
            {selectedAsset?.uri ? (
              <Image source={{ uri: selectedAsset.uri }} style={styles.previewImage} />
            ) : (
              <View style={styles.emptyPreview}>
                <Ionicons name="receipt-outline" size={28} color={colors.textSecondary} />
                <Text style={styles.emptyPreviewText}>Pick a receipt to start OCR</Text>
              </View>
            )}
          </View>

          {scanning ? (
            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>Scanning...</Text>
              <Text style={styles.infoText}>Running OCR extraction on your image.</Text>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorTitle}>OCR Failed</Text>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {ocrResult ? (
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>OCR Result</Text>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Merchant</Text>
                <Text style={styles.resultValue}>{suggestedMerchant}</Text>
              </View>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Amount</Text>
                <Text style={styles.resultValue}>
                  {CURRENCY_SYMBOL} {suggestedAmount.toFixed(2)}
                </Text>
              </View>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Date</Text>
                <Text style={styles.resultValue}>{ocrResult?.date_guess || "Not found"}</Text>
              </View>

              <Text style={styles.linesTitle}>Detected Lines</Text>
              {(ocrResult?.lines || []).slice(0, 12).map((line, index) => (
                <Text key={`${line}-${index}`} style={styles.lineText}>
                  {index + 1}. {line}
                </Text>
              ))}

              <View style={styles.ctaRow}>
                <Pressable style={styles.secondaryButton} onPress={routeToAddExpense}>
                  <Text style={styles.secondaryButtonText}>Use in Add Expense</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryButton, savingExpense && styles.buttonDisabled]}
                  onPress={saveReceiptAsExpense}
                  disabled={savingExpense}
                >
                  <Text style={styles.primaryButtonText}>
                    {savingExpense ? "Saving..." : "Save Expense"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 32,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: 5,
    marginBottom: 14,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 11,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  actionButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  previewCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: "hidden",
    minHeight: 220,
    marginBottom: 12,
  },
  previewImage: {
    width: "100%",
    height: 260,
    resizeMode: "cover",
  },
  emptyPreview: {
    minHeight: 220,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  emptyPreviewText: {
    color: colors.textSecondary,
    textAlign: "center",
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    padding: 14,
    marginBottom: 12,
  },
  infoTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 4,
  },
  infoText: {
    color: colors.textSecondary,
  },
  errorCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: colors.cardSoft,
    padding: 14,
    marginBottom: 12,
  },
  errorTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 4,
  },
  errorText: {
    color: colors.warning,
    lineHeight: 18,
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 14,
  },
  resultTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 10,
  },
  resultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultLabel: {
    color: colors.textSecondary,
    fontWeight: "600",
  },
  resultValue: {
    color: colors.textPrimary,
    fontWeight: "700",
    textAlign: "right",
    flex: 1,
  },
  linesTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 8,
  },
  lineText: {
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 3,
  },
  ctaRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 12,
  },
  primaryButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
  },
  primaryButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
    fontSize: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
