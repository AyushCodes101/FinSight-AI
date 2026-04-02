import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import {
  getCurrentUser,
  googleLogin,
  logout,
  requestOtp,
  setAuthToken,
  verifyOtp,
} from "../services/api";

const AuthContext = createContext(null);
const SESSION_STORAGE_KEY = "@finsight_ai/session_v1";

const isExpiredOrInvalidSessionError = (message = "") => {
  const normalized = String(message).toLowerCase();
  return (
    normalized.includes("invalid session") ||
    normalized.includes("session token has expired") ||
    normalized.includes("authorization token missing")
  );
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [otpSession, setOtpSession] = useState(null);

  const persistSession = useCallback(async (nextToken, nextUser) => {
    try {
      if (!nextToken) {
        await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
        return;
      }

      await AsyncStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ token: nextToken, user: nextUser || null })
      );
    } catch {
      // Keep in-memory session even if local persistence temporarily fails.
    }
  }, []);

  const applySession = useCallback(async (nextToken, nextUser) => {
    setToken(nextToken || "");
    setUser(nextUser || null);
    setAuthToken(nextToken || "");
    await persistSession(nextToken || "", nextUser || null);
  }, [persistSession]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
        if (!raw || !active) {
          return;
        }

        const parsed = JSON.parse(raw);
        const storedToken = parsed?.token || "";
        if (!storedToken) {
          return;
        }

        setToken(storedToken);
        setUser(parsed?.user || null);
        setAuthToken(storedToken);

        try {
          const refreshedUser = await getCurrentUser();
          if (active) {
            setUser(refreshedUser);
            await persistSession(storedToken, refreshedUser);
          }
        } catch (refreshError) {
          if (isExpiredOrInvalidSessionError(refreshError?.message)) {
            await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
            if (active) {
              setToken("");
              setUser(null);
              setAuthToken("");
            }
          }
        }
      } catch {
        try {
          await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
        } catch {
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, [persistSession]);

  const startOtpLogin = async ({ identifier, channel, authIntent = "signin" }) => {
    setAuthLoading(true);
    try {
      const response = await requestOtp({
        identifier,
        channel,
        auth_intent: authIntent,
      });
      setOtpSession({
        identifier,
        channel,
        authIntent,
        otpSessionId: response.otp_session_id,
        devOtp: response.dev_otp || "",
      });
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const completeOtpLogin = async ({ otp, displayName, avatarBase64 }) => {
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
        avatar_base64: avatarBase64,
        auth_intent: otpSession.authIntent || "signin",
      });
      await applySession(response.access_token, response.user);
      setOtpSession(null);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const continueWithGoogle = async ({
    idToken,
    email,
    displayName,
    avatarBase64,
    authIntent = "signin",
  }) => {
    setAuthLoading(true);
    try {
      const response = await googleLogin({
        id_token: idToken,
        email,
        display_name: displayName,
        avatar_base64: avatarBase64,
        auth_intent: authIntent,
      });
      await applySession(response.access_token, response.user);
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

  const clearSession = useCallback(async () => {
    await applySession("", null);
    setOtpSession(null);
  }, [applySession]);

  const signOut = async () => {
    try {
      if (token) {
        await logout();
      }
    } finally {
      await clearSession();
    }
  };

  const value = {
    token,
    user,
    authLoading,
    authReady,
    otpSession,
    startOtpLogin,
    completeOtpLogin,
    continueWithGoogle,
    refreshCurrentUser,
    signOut,
    clearSession,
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
