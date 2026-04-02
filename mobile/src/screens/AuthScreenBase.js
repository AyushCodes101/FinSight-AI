import { AntDesign, Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import AnimatedScreen from "../components/AnimatedScreen";
import AvatarPickerCard from "../components/auth/AvatarPickerCard";
import AuthField from "../components/auth/AuthField";
import AuthHero from "../components/auth/AuthHero";
import SocialAuthButton from "../components/auth/SocialAuthButton";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import { APP_NAME } from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

const CHANNELS = [
  { key: "phone", label: "Phone OTP" },
  { key: "email", label: "Email OTP" },
  { key: "google", label: "Google Login" },
];
const APP_LOGO = require("../../assets/images/icon.png");

const MODE_COPY = {
  signin: {
    heroTitle: "Sign in to your Account",
    heroSubtitle: "Fast secure access with OTP or Google.",
    submitOtp: "Verify OTP",
    verifyLoadingLabel: "Verifying...",
    requestOtpLabel: "Request OTP",
    requestOtpLoadingLabel: "Requesting...",
    googleButton: "Login with Google",
    googleLoadingLabel: "Signing in...",
    separatorText: "Or login with",
    switchPrompt: "Don't have an account?",
    switchRoute: "Signup",
    switchAction: "Register",
    errorTitle: "Login Failed",
    displayNameLabel: "Display Name (optional)",
    displayNamePlaceholder: "Your name",
  },
  signup: {
    heroTitle: "Create your Account",
    heroSubtitle: "Set up your FinSight profile and start AI-powered tracking.",
    submitOtp: "Verify & Create",
    verifyLoadingLabel: "Creating account...",
    requestOtpLabel: "Send OTP",
    requestOtpLoadingLabel: "Sending...",
    googleButton: "Create with Google",
    googleLoadingLabel: "Creating...",
    separatorText: "Or sign up with",
    switchPrompt: "Have an account?",
    switchRoute: "Login",
    switchAction: "Login",
    errorTitle: "Signup Failed",
    displayNameLabel: "Full Name",
    displayNamePlaceholder: "Enter your full name",
  },
};

export default function AuthScreenBase({ mode = "signin", navigation }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  const copy = MODE_COPY[mode] || MODE_COPY.signin;
  const isSignup = mode === "signup";
  const {
    authLoading,
    otpSession,
    startOtpLogin,
    completeOtpLogin,
    continueWithGoogle,
    clearOtpSession,
  } = useAuth();

  const [channel, setChannel] = useState("phone");
  const [identifier, setIdentifier] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [googleEmail, setGoogleEmail] = useState("");
  const [avatarUri, setAvatarUri] = useState("");
  const [avatarBase64, setAvatarBase64] = useState("");
  const [acceptPolicies, setAcceptPolicies] = useState(false);
  const [error, setError] = useState("");

  const devOtpPreview = useMemo(() => otpSession?.devOtp || "", [otpSession]);
  const hasActiveOtpSession =
    otpSession &&
    otpSession.channel === channel &&
    otpSession.identifier.toLowerCase() === identifier.trim().toLowerCase();
  const verificationTitle = isSignup ? "Verify OTP to Create Account" : "Verify OTP to Login";
  const validateOnboardingFields = () => {
    if (!isSignup) {
      return true;
    }
    if (!displayName.trim()) {
      setError("Full name is required to create an account.");
      return false;
    }
    if (!acceptPolicies) {
      setError("Please accept terms and privacy policy to continue.");
      return false;
    }
    return true;
  };

  const handlePickAvatar = async () => {
    setError("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert("Permission Required", "Allow photo access to upload your profile image.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        base64: true,
        quality: 0.65,
      });
      if (result.canceled || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];
      setAvatarUri(asset.uri || "");
      setAvatarBase64(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : "");
    } catch (pickerError) {
      setError(pickerError.message || "Unable to select profile image.");
    }
  };

  const clearAvatar = () => {
    setAvatarUri("");
    setAvatarBase64("");
  };

  const handleRequestOtp = async () => {
    setError("");
    if (!validateOnboardingFields()) {
      return;
    }
    if (!identifier.trim()) {
      setError(channel === "phone" ? "Phone number is required." : "Email is required.");
      return;
    }

    try {
      const response = await startOtpLogin({
        identifier: identifier.trim(),
        channel,
        authIntent: mode,
      });
      Alert.alert(
        isSignup ? "Registration OTP Sent" : "OTP Sent",
        response.dev_otp
          ? `Development OTP: ${response.dev_otp}`
          : "OTP sent successfully. Enter the code to continue."
      );
    } catch (requestError) {
      setError(requestError.message || "Unable to request OTP.");
    }
  };

  const handleVerifyOtp = async () => {
    setError("");
    if (!validateOnboardingFields()) {
      return;
    }
    if (!otpInput.trim()) {
      setError("Enter OTP to continue.");
      return;
    }

    try {
      await completeOtpLogin({
        otp: otpInput.trim(),
        displayName: displayName.trim() || undefined,
        avatarBase64: avatarBase64 || undefined,
      });
    } catch (verifyError) {
      setError(verifyError.message || "OTP verification failed.");
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    if (!validateOnboardingFields()) {
      return;
    }
    if (!googleEmail.trim()) {
      setError("Email required for Google login.");
      return;
    }

    try {
      await continueWithGoogle({
        idToken: `google_mock:${googleEmail.trim().toLowerCase()}`,
        email: googleEmail.trim().toLowerCase(),
        displayName: displayName.trim() || undefined,
        avatarBase64: avatarBase64 || undefined,
        authIntent: mode,
      });
    } catch (googleError) {
      setError(googleError.message || "Google login failed.");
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

          <View style={[styles.card, isSignup && styles.cardSignup]}>
            <AuthHero
              title={hasActiveOtpSession ? verificationTitle : copy.heroTitle}
              subtitle={copy.heroSubtitle}
            />

            <View style={styles.formBody}>
              <AuthField
                label={`${copy.displayNameLabel}${isSignup ? " *" : ""}`}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder={copy.displayNamePlaceholder}
              />

              <AvatarPickerCard
                avatarUri={avatarUri}
                onPick={handlePickAvatar}
                onClear={clearAvatar}
                disabled={authLoading}
              />

              <View style={styles.channelRow}>
                {CHANNELS.map((item) => {
                  const selected = channel === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      style={[styles.channelChip, selected && styles.channelChipSelected]}
                      onPress={() => {
                        setChannel(item.key);
                        setError("");
                        clearOtpSession();
                        setOtpInput("");
                      }}
                    >
                      <Text
                        style={[
                          styles.channelChipText,
                          selected && styles.channelChipTextSelected,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {channel === "google" ? (
                <>
                  <AuthField
                    label="Google Email"
                    value={googleEmail}
                    onChangeText={setGoogleEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="name@example.com"
                  />

                  <Pressable
                    style={[styles.primaryButton, authLoading && styles.buttonDisabled]}
                    onPress={handleGoogleLogin}
                    disabled={authLoading}
                  >
                    <Text style={styles.primaryButtonText}>
                      {authLoading ? copy.googleLoadingLabel : copy.googleButton}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <AuthField
                    label={channel === "phone" ? "Phone Number" : "Email Address"}
                    value={identifier}
                    onChangeText={(value) => {
                      setIdentifier(value);
                      if (otpSession && otpSession.identifier !== value.trim()) {
                        clearOtpSession();
                        setOtpInput("");
                      }
                    }}
                    autoCapitalize="none"
                    keyboardType={channel === "phone" ? "phone-pad" : "email-address"}
                    placeholder={channel === "phone" ? "+91xxxxxxxxxx" : "name@example.com"}
                  />

                  {!hasActiveOtpSession ? (
                    <Pressable
                      style={[styles.primaryButton, authLoading && styles.buttonDisabled]}
                      onPress={handleRequestOtp}
                      disabled={authLoading}
                    >
                      <Text style={styles.primaryButtonText}>
                        {authLoading ? copy.requestOtpLoadingLabel : copy.requestOtpLabel}
                      </Text>
                    </Pressable>
                  ) : (
                    <>
                      <AuthField
                        label="OTP"
                        value={otpInput}
                        onChangeText={setOtpInput}
                        keyboardType="number-pad"
                        placeholder="Enter OTP"
                      />

                      {devOtpPreview ? (
                        <Text style={styles.devOtpText}>Dev OTP: {devOtpPreview}</Text>
                      ) : null}

                      <View style={styles.verifyRow}>
                        <Pressable
                          style={[styles.secondaryButton, authLoading && styles.buttonDisabled]}
                          onPress={() => setOtpInput("")}
                          disabled={authLoading}
                        >
                          <Text style={styles.secondaryButtonText}>Clear</Text>
                        </Pressable>
                        <Pressable
                          style={[
                            styles.primaryButton,
                            styles.verifyButton,
                            authLoading && styles.buttonDisabled,
                          ]}
                          onPress={handleVerifyOtp}
                          disabled={authLoading}
                        >
                          <Text style={styles.primaryButtonText}>
                            {authLoading ? copy.verifyLoadingLabel : copy.submitOtp}
                          </Text>
                        </Pressable>
                      </View>
                    </>
                  )}
                </>
              )}

              {isSignup ? (
                <Pressable
                  style={styles.termsRow}
                  onPress={() => setAcceptPolicies((prev) => !prev)}
                >
                  <View style={[styles.checkbox, acceptPolicies && styles.checkboxChecked]}>
                    {acceptPolicies ? (
                      <Ionicons name="checkmark" size={13} color="#052117" />
                    ) : null}
                  </View>
                  <Text style={styles.termsText}>
                    I agree to Terms of Service and Privacy Policy.
                  </Text>
                </Pressable>
              ) : null}

              <View style={styles.separatorRow}>
                <View style={styles.separatorLine} />
                <Text style={styles.separatorText}>{copy.separatorText}</Text>
                <View style={styles.separatorLine} />
              </View>

              <View style={styles.socialRow}>
                <SocialAuthButton
                  label="Apple"
                  disabled
                  icon={<Ionicons name="logo-apple" size={16} color={colors.textPrimary} />}
                />
                <SocialAuthButton
                  label="Google"
                  onPress={handleGoogleLogin}
                  disabled={authLoading || !googleEmail.trim()}
                  icon={<AntDesign name="google" size={15} color="#EA4335" />}
                />
              </View>

              <Pressable
                style={styles.switchRow}
                onPress={() => navigation.navigate(copy.switchRoute)}
              >
                <Text style={styles.switchText}>
                  {copy.switchPrompt}{" "}
                  <Text style={styles.switchAction}>{copy.switchAction}</Text>
                </Text>
              </Pressable>
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorTitle}>{copy.errorTitle}</Text>
              <Text style={styles.errorMessage}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const getStyles = (colors) => StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
  },
  brandHeader: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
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
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  cardSignup: {
    borderColor: colors.accentStrong,
  },
  formBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  channelRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  channelChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 7,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
  },
  channelChipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  channelChipText: {
    color: colors.textSecondary,
    fontWeight: "700",
    fontSize: 11,
  },
  channelChipTextSelected: {
    color: colors.textPrimary,
  },
  primaryButton: {
    borderRadius: 12,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 2,
  },
  primaryButtonText: {
    color: colors.textOnAccent,
    fontWeight: "700",
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.56,
  },
  devOtpText: {
    color: colors.accent,
    marginBottom: 9,
    fontWeight: "700",
    fontSize: 13,
  },
  verifyRow: {
    flexDirection: "row",
    gap: 8,
  },
  verifyButton: {
    flex: 1,
  },
  secondaryButton: {
    minWidth: 92,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 13,
  },
  separatorRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 12,
    gap: 8,
  },
  separatorLine: {
    height: 1,
    flex: 1,
    backgroundColor: colors.border,
  },
  separatorText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  termsRow: {
    marginTop: 10,
    marginBottom: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    borderColor: colors.success,
    backgroundColor: colors.success,
  },
  termsText: {
    color: colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  socialRow: {
    flexDirection: "row",
    gap: 8,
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
  errorBanner: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    padding: 14,
    alignItems: "center",
  },
  errorTitle: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 4,
  },
  errorMessage: {
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
});
