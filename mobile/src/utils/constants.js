import Constants from "expo-constants";
import { Platform } from "react-native";

const getExpoHost = () => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    return hostUri.split(":")[0];
  }

  const debuggerHost = Constants.manifest2?.extra?.expoGo?.debuggerHost;
  if (debuggerHost) {
    return debuggerHost.split(":")[0];
  }

  return "";
};

export const APP_NAME = "FinSight AI";
export const DEFAULT_USER_ID = process.env.EXPO_PUBLIC_DEFAULT_USER_ID || "demo_user_001";
export const CURRENCY_SYMBOL = "Rs";
const expoHost = getExpoHost();
const customBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

const candidates = customBaseUrl
  ? [customBaseUrl]
  : [
      ...(Platform.OS === "android" ? ["http://10.0.2.2:8000"] : []),
      ...(expoHost ? [`http://${expoHost}:8000`] : []),
      "http://127.0.0.1:8000",
      "http://localhost:8000",
    ];

export const API_BASE_URL_CANDIDATES = [...new Set(candidates)];
export const API_BASE_URL = API_BASE_URL_CANDIDATES[0];

export const SCREEN_BACKGROUND = "#08070F";
export const SCREEN_BACKGROUND_ALT = "#14122A";
export const CARD_BACKGROUND = "#121320";
export const CARD_BACKGROUND_SOFT = "#181B2C";
export const TEXT_PRIMARY = "#F3F4FF";
export const TEXT_SECONDARY = "#A2A8C7";
export const TEXT_MUTED = "#71779A";
export const BORDER_COLOR = "#2A2E48";
export const ACCENT = "#5B3CF8";
export const ACCENT_STRONG = "#6E4EFF";
export const ACCENT_SOFT = "rgba(91,60,248,0.20)";
export const TEXT_ON_ACCENT = "#F8F7FF";
export const DANGER = "#FF6B6B";
export const SUCCESS = "#52D273";
export const WARNING = "#FFC857";

export const CATEGORY_COLORS = {
  food: "#FF8A65",
  travel: "#7DA4FF",
  shopping: "#FFC857",
  bills: "#8BE9A8",
  others: "#B4BDD8",
};
