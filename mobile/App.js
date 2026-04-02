import React from "react";
import { StatusBar } from "expo-status-bar";

import AppNavigator from "./src/navigation/AppNavigator";
import LoadingState from "./src/components/LoadingState";
import ScreenContainer from "./src/components/ScreenContainer";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import AuthNavigator from "./src/navigation/AuthNavigator";
import { ThemeProvider, useAppTheme } from "./src/context/ThemeContext";

function RootContent() {
  const { isAuthenticated, authReady } = useAuth();

  if (!authReady) {
    return (
      <ScreenContainer>
        <LoadingState message="Restoring your secure session..." />
      </ScreenContainer>
    );
  }

  return isAuthenticated ? <AppNavigator /> : <AuthNavigator />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemeAwareStatusBar />
        <RootContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

function ThemeAwareStatusBar() {
  const { isDark } = useAppTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}
