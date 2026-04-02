import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LightThemeColors, DarkThemeColors } from "../utils/constants";

const ThemeContext = createContext({});

export const useAppTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const systemColor = useColorScheme();
  const [themePreference, setThemePreference] = useState("system"); // 'system', 'light', 'dark'
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem("theme_preference");
        if (savedTheme) {
          setThemePreference(savedTheme);
        }
      } catch (e) {
        console.warn("Failed to load theme preference (AsyncStorage unavailable/unlinked). Defaulting to system.", e.message);
      } finally {
        setIsReady(true);
      }
    };
    loadTheme();
  }, []);

  const changeTheme = async (newTheme) => {
    setThemePreference(newTheme);
    try {
      await AsyncStorage.setItem("theme_preference", newTheme);
    } catch (e) {
      console.warn("Failed to save theme preference securely", e.message);
    }
  };

  const isDark = themePreference === "system" ? systemColor === "dark" : themePreference === "dark";
  const colors = isDark ? DarkThemeColors : LightThemeColors;

  return (
    <ThemeContext.Provider value={{ colors, isDark, themePreference, changeTheme, isReady }}>
      {children}
    </ThemeContext.Provider>
  );
};
