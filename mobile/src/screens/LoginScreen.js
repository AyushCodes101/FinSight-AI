import { AntDesign, Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import AnimatedScreen from "../components/AnimatedScreen";
import AuthField from "../components/auth/AuthField";
import AuthHero from "../components/auth/AuthHero";
import SocialAuthButton from "../components/auth/SocialAuthButton";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import {
  ACCENT,
  ACCENT_SOFT,
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  TEXT_ON_ACCENT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

const CHANNELS = [
  { key: "phone", label: "Phone OTP" },
  { key: "email", label: "Email OTP" },
  { key: "google", label: "Google Login" },
];

export default function LoginScreen() {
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
  const [error, setError] = useState("");

  const devOtpPreview = useMemo(() => otpSession?.devOtp || "", [otpSession]);
  const hasActiveOtpSession =
    otpSession &&
    otpSession.channel === channel &&
    otpSession.identifier.toLowerCase() === identifier.trim().toLowerCase();

  const handleRequestOtp = async () => {
    setError("");
    if (!identifier.trim()) {
      setError(channel === "phone" ? "Phone number is required." : "Email is required.");
      return;
    }

    try {
      const response = await startOtpLogin({
        identifier: identifier.trim(),
        channel,
      });
      Alert.alert(
        "OTP Sent",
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
    if (!otpInput.trim()) {
      setError("Enter OTP to continue.");
      return;
    }

    try {
      await completeOtpLogin({
        otp: otpInput.trim(),
        displayName: displayName.trim() || undefined,
      });
    } catch (verifyError) {
      setError(verifyError.message || "OTP verification failed.");
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    if (!googleEmail.trim()) {
      setError("Email required for Google login.");
      return;
    }

    try {
      await continueWithGoogle({
        idToken: `google_mock:${googleEmail.trim().toLowerCase()}`,
        email: googleEmail.trim().toLowerCase(),
        displayName: displayName.trim() || undefined,
      });
    } catch (googleError) {
      setError(googleError.message || "Google login failed.");
    }
  };

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.profileChip}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>
                {displayName?.trim()?.[0]?.toUpperCase() || "F"}
              </Text>
            </View>
            <Text style={styles.profileChipText}>
              {displayName?.trim() || "FinSight Member"}
            </Text>
          </View>

          <View style={styles.card}>
            <AuthHero
              title={
                hasActiveOtpSession ? "Verify your OTP" : "Sign in to your Account"
              }
              subtitle="Please enter your credentials to continue."
            />

            <View style={styles.formBody}>
              <AuthField
                label="Display Name (optional)"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your name"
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
                      {authLoading ? "Signing in..." : "Login"}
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
                        {authLoading ? "Requesting..." : "Request OTP"}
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
                            {authLoading ? "Verifying..." : "Verify OTP"}
                          </Text>
                        </Pressable>
                      </View>
                    </>
                  )}
                </>
              )}

              <View style={styles.separatorRow}>
                <View style={styles.separatorLine} />
                <Text style={styles.separatorText}>Or login with</Text>
                <View style={styles.separatorLine} />
              </View>

              <View style={styles.socialRow}>
                <SocialAuthButton
                  label="Apple"
                  disabled
                  icon={<Ionicons name="logo-apple" size={16} color={TEXT_PRIMARY} />}
                />
                <SocialAuthButton
                  label="Google"
                  onPress={handleGoogleLogin}
                  disabled={authLoading || !googleEmail.trim()}
                  icon={<AntDesign name="google" size={15} color="#EA4335" />}
                />
              </View>

              <Text style={styles.footNote}>
                For Google dev mode, enter email above then tap Google.
              </Text>
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorTitle}>Login Failed</Text>
              <Text style={styles.errorMessage}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>
      </AnimatedScreen>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
  },
  profileChip: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  profileAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ACCENT_SOFT,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    fontSize: 12,
  },
  profileChipText: {
    color: TEXT_PRIMARY,
    fontSize: 12,
    fontWeight: "600",
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND,
    overflow: "hidden",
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
    borderColor: BORDER_COLOR,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 7,
    backgroundColor: CARD_BACKGROUND_SOFT,
    alignItems: "center",
  },
  channelChipSelected: {
    borderColor: ACCENT,
    backgroundColor: ACCENT_SOFT,
  },
  channelChipText: {
    color: TEXT_SECONDARY,
    fontWeight: "700",
    fontSize: 11,
  },
  channelChipTextSelected: {
    color: TEXT_PRIMARY,
  },
  primaryButton: {
    borderRadius: 12,
    backgroundColor: ACCENT,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 2,
  },
  primaryButtonText: {
    color: TEXT_ON_ACCENT,
    fontWeight: "700",
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.56,
  },
  devOtpText: {
    color: ACCENT,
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
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: TEXT_PRIMARY,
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
    backgroundColor: BORDER_COLOR,
  },
  separatorText: {
    color: TEXT_SECONDARY,
    fontSize: 12,
  },
  socialRow: {
    flexDirection: "row",
    gap: 8,
  },
  footNote: {
    marginTop: 12,
    color: TEXT_SECONDARY,
    textAlign: "center",
    fontSize: 11,
    lineHeight: 16,
  },
  errorBanner: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    padding: 14,
    alignItems: "center",
  },
  errorTitle: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    marginBottom: 4,
  },
  errorMessage: {
    color: TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 18,
  },
});

