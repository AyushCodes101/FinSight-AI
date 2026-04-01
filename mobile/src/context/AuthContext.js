import React, { createContext, useContext, useState } from "react";

import {
  getCurrentUser,
  googleLogin,
  logout,
  requestOtp,
  setAuthToken,
  verifyOtp,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [otpSession, setOtpSession] = useState(null);

  const startOtpLogin = async ({ identifier, channel }) => {
    setAuthLoading(true);
    try {
      const response = await requestOtp({ identifier, channel });
      setOtpSession({
        identifier,
        channel,
        otpSessionId: response.otp_session_id,
        devOtp: response.dev_otp || "",
      });
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const completeOtpLogin = async ({ otp, displayName }) => {
    if (!otpSession?.otpSessionId) {
      throw new Error("OTP session missing. Please request OTP again.");
    }
    setAuthLoading(true);
    try {
      const response = await verifyOtp({
        identifier: otpSession.identifier,
        channel: otpSession.channel,
        otp_session_id: otpSession.otpSessionId,
        otp,
        display_name: displayName,
      });
      setToken(response.access_token);
      setUser(response.user);
      setOtpSession(null);
      setAuthToken(response.access_token);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const continueWithGoogle = async ({ idToken, email, displayName }) => {
    setAuthLoading(true);
    try {
      const response = await googleLogin({
        id_token: idToken,
        email,
        display_name: displayName,
      });
      setToken(response.access_token);
      setUser(response.user);
      setAuthToken(response.access_token);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshCurrentUser = async () => {
    if (!token) {
      return null;
    }
    setAuthLoading(true);
    try {
      const response = await getCurrentUser();
      setUser(response);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    try {
      if (token) {
        await logout();
      }
    } finally {
      setToken("");
      setUser(null);
      setOtpSession(null);
      setAuthToken("");
    }
  };

  const value = {
    token,
    user,
    authLoading,
    otpSession,
    startOtpLogin,
    completeOtpLogin,
    continueWithGoogle,
    refreshCurrentUser,
    signOut,
    clearOtpSession: () => setOtpSession(null),
    isAuthenticated: Boolean(token),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
