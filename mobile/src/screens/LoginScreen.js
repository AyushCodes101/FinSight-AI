import { AntDesign, Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AnimatedScreen from "../components/AnimatedScreen";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import { APP_NAME } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const APP_LOGO = require("../../assets/images/icon.png");
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

const isNotRegisteredMessage = (message = "") =>
  String(message).toLowerCase().includes("not registered");

const normalizeIdentifier = (value = "") => value.trim();

const detectChannel = (value = "") => {
  const normalized = normalizeIdentifier(value);
  if (EMAIL_REGEX.test(normalized.toLowerCase())) {
    return "email";
  }
  if (PHONE_REGEX.test(normalized)) {
    return "phone";
  }
  return "";
};

export default function LoginScreen({ navigation }) {
  const { authLoading, otpSession, startOtpLogin, completeOtpLogin, continueWithGoogle } =
    useAuth();
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const [identifier, setIdentifier] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [error, setError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [warningVisible, setWarningVisible] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");

  const devOtpPreview = useMemo(() => otpSession?.devOtp || "", [otpSession]);
  const activeChannel = useMemo(() => detectChannel(identifier), [identifier]);

  useEffect(() => {
    if (!warningVisible) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setWarningVisible(false);
    }, 2400);
    return () => clearTimeout(timer);
  }, [warningVisible]);

  const showWarningSplash = (message) => {
    setWarningMessage(message || "Identifier is not registered.");
    setWarningVisible(true);
  };

  const handleGenerateOtp = async () => {
    setError("");
    setOtpError("");
    const normalized = normalizeIdentifier(identifier);
    const channel = detectChannel(normalized);
    if (!channel) {
      setError("Enter a valid phone number or email.");
      return;
    }

    try {
      await startOtpLogin({
        identifier: channel === "email" ? normalized.toLowerCase() : normalized,
        channel,
        authIntent: "signin",
      });
      setOtpInput("");
      setOtpModalVisible(true);
    } catch (requestError) {
      const message = requestError.message || "Unable to generate OTP.";
      if (isNotRegisteredMessage(message)) {
        showWarningSplash(message);
      } else {
        setError(message);
      }
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError("");
    if (!otpInput.trim()) {
      setOtpError("Please enter OTP to continue.");
      return;
    }
    try {
      await completeOtpLogin({ otp: otpInput.trim() });
      setOtpModalVisible(false);
      setOtpInput("");
    } catch (verifyError) {
      const message = verifyError.message || "OTP verification failed.";
      if (isNotRegisteredMessage(message)) {
        setOtpModalVisible(false);
        showWarningSplash(message);
      } else {
        setOtpError(message);
      }
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    const normalized = normalizeIdentifier(identifier).toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      setError("Enter your registered email to continue with Google.");
      return;
    }

    try {
      await continueWithGoogle({
        idToken: `google_mock:${normalized}`,
        email: normalized,
        authIntent: "signin",
      });
    } catch (googleError) {
      const message = googleError.message || "Google login failed.";
      if (isNotRegisteredMessage(message)) {
        showWarningSplash(message);
      } else {
        setError(message);
      }
    }
  };

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.brandHeader}>
            <Image source={APP_LOGO} style={styles.brandLogo} />
            <Text style={styles.brandTitle}>{APP_NAME}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Login</Text>
            <Text style={styles.subheading}>
              Enter your registered phone/email and continue securely with OTP or Google.
            </Text>

            <TextInput
              value={identifier}
              onChangeText={(value) => {
                setIdentifier(value);
                setError("");
              }}
              autoCapitalize="none"
              keyboardType={activeChannel === "phone" ? "phone-pad" : "email-address"}
              placeholder="Phone number or email"
              placeholderTextColor="#7D84A8"
              style={styles.input}
              editable={!authLoading}
            />

            <Pressable
              style={[styles.primaryButton, authLoading && styles.buttonDisabled]}
              onPress={handleGenerateOtp}
              disabled={authLoading}
            >
              <Text style={styles.primaryButtonText}>
                {authLoading ? "Generating..." : "Generate OTP"}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.googleButton, authLoading && styles.buttonDisabled]}
              onPress={handleGoogleLogin}
              disabled={authLoading}
            >
              <AntDesign name="google" size={16} color="#EA4335" />
              <Text style={styles.googleButtonText}>
                {authLoading ? "Please wait..." : "Continue with Google"}
              </Text>
            </Pressable>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable style={styles.switchRow} onPress={() => navigation.navigate("Signup")}>
              <Text style={styles.switchText}>
                {"Don't have an account? "}
                <Text style={styles.switchAction}>Register</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </AnimatedScreen>

      <Modal
        visible={otpModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOtpModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Verify OTP</Text>
            <Text style={styles.modalSubtitle}>Enter the OTP sent to your identifier.</Text>
            <TextInput
              value={otpInput}
              onChangeText={setOtpInput}
              keyboardType="number-pad"
              placeholder="Enter OTP"
              placeholderTextColor="#7D84A8"
              style={styles.modalInput}
              editable={!authLoading}
            />
            {devOtpPreview ? <Text style={styles.devOtpText}>Dev OTP: {devOtpPreview}</Text> : null}
            {otpError ? <Text style={styles.errorText}>{otpError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalSecondaryButton, authLoading && styles.buttonDisabled]}
                onPress={() => setOtpModalVisible(false)}
                disabled={authLoading}
              >
                <Text style={styles.modalSecondaryButtonText}>Close</Text>
              </Pressable>
              <Pressable
                style={[styles.modalPrimaryButton, authLoading && styles.buttonDisabled]}
                onPress={handleVerifyOtp}
                disabled={authLoading}
              >
                <Text style={styles.modalPrimaryButtonText}>
                  {authLoading ? "Verifying..." : "Verify OTP"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={warningVisible} animationType="fade">
        <View style={styles.warningOverlay}>
          <View style={styles.warningCard}>
            <Ionicons name="warning-outline" size={30} color={colors.warning} />
            <Text style={styles.warningTitle}>Not Registered</Text>
            <Text style={styles.warningText}>{warningMessage}</Text>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  brandHeader: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandLogo: {
    width: 52,
    height: 52,
    borderRadius: 14,
    marginBottom: 8,
  },
  brandTitle: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.accentStrong,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 16,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "900",
    textAlign: "center",
  },
  subheading: {
    marginTop: 8,
    marginBottom: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 19,
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  primaryButton: {
    borderRadius: 12,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
    fontSize: 14,
  },
  googleButton: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  googleButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 13,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  errorText: {
    color: colors.warning,
    marginTop: 10,
    lineHeight: 18,
  },
  switchRow: {
    alignItems: "center",
    marginTop: 14,
  },
  switchText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  switchAction: {
    color: colors.accent,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(1,2,10,0.72)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 14,
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  modalSubtitle: {
    color: colors.textSecondary,
    marginBottom: 10,
  },
  modalInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  devOtpText: {
    color: colors.accent,
    marginTop: 8,
    fontWeight: "700",
  },
  modalActions: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8,
  },
  modalSecondaryButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  modalSecondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  modalPrimaryButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  modalPrimaryButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
  warningOverlay: {
    flex: 1,
    backgroundColor: "rgba(1,2,10,0.6)",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  warningCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: "center",
  },
  warningTitle: {
    marginTop: 8,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
  },
  warningText: {
    marginTop: 6,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
