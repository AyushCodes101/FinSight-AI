import Constants from "expo-constants";
import { NativeModules, Platform } from "react-native";

const stripTrailingSlashes = (value = "") => value.replace(/\/+$/, "");
const asTrimmedString = (value) => (typeof value === "string" ? value.trim() : "");
const API_PORT = asTrimmedString(process.env.EXPO_PUBLIC_API_PORT) || "8000";

const extractHost = (value = "") => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  try {
    if (trimmed.includes("://")) {
      return new URL(trimmed).hostname;
    }
  } catch {
  }

  return trimmed.split("/")[0].split(":")[0];
};

const isPrivateIpv4Host = (host) => {
  const matched = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!matched) {
    return false;
  }

  const octets = matched.slice(1).map(Number);
  if (octets.some((octet) => Number.isNaN(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  return (
    octets[0] === 10
    || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
    || (octets[0] === 192 && octets[1] === 168)
  );
};

const isLikelyLocalBackendHost = (host) =>
  host === "localhost" || host === "127.0.0.1" || host.endsWith(".local") || isPrivateIpv4Host(host);

const getExpoHosts = () => {
  const sourceCodeScriptUrl = NativeModules?.SourceCode?.scriptURL;
  const hostCandidates = [
    Constants.expoGoConfig?.debuggerHost,
    Constants.expoGoConfig?.hostUri,
    Constants.manifest?.debuggerHost,
    Constants.manifest?.hostUri,
    Constants.manifest2?.extra?.expoGo?.debuggerHost,
    Constants.manifest2?.extra?.expoClient?.hostUri,
    Constants.expoConfig?.extra?.expoGo?.debuggerHost,
    Constants.expoConfig?.extra?.expoClient?.hostUri,
    Constants.expoConfig?.hostUri,
    Constants.linkingUri,
    sourceCodeScriptUrl,
  ]
    .map((host) => extractHost(asTrimmedString(host)))
    .filter((host) => isLikelyLocalBackendHost(host));

  return [...new Set(hostCandidates)];
};

export const APP_NAME = "FinSight AI";
export const DEFAULT_USER_ID = process.env.EXPO_PUBLIC_DEFAULT_USER_ID || "demo_user_001";
export const CURRENCY_SYMBOL = "Rs";
const expoHosts = getExpoHosts();
const isAndroidEmulator = Platform.OS === "android" && !Constants.isDevice;
const appConfigBaseUrl = asTrimmedString(Constants.expoConfig?.extra?.apiBaseUrl);
const customBaseUrl = stripTrailingSlashes(asTrimmedString(process.env.EXPO_PUBLIC_API_BASE_URL) || appConfigBaseUrl);
const expoBaseUrls = expoHosts.map((host) => `http://${host}:${API_PORT}`);
const emulatorCandidates = isAndroidEmulator
  ? [
      `http://127.0.0.1:${API_PORT}`,
      `http://localhost:${API_PORT}`,
      `http://10.0.2.2:${API_PORT}`,
      `http://10.0.3.2:${API_PORT}`,
    ]
  : [];
const defaultCandidates = [
  ...emulatorCandidates,
  ...(Platform.OS === "android" ? [`http://10.0.2.2:${API_PORT}`, `http://10.0.3.2:${API_PORT}`] : []),
  ...expoBaseUrls,
  `http://127.0.0.1:${API_PORT}`,
  `http://localhost:${API_PORT}`,
];

const candidates = customBaseUrl
  ? [customBaseUrl, ...defaultCandidates]
  : defaultCandidates;

export const API_BASE_URL_CANDIDATES = [...new Set(candidates.map((url) => stripTrailingSlashes(url)))];
export const API_BASE_URL = API_BASE_URL_CANDIDATES[0];

export const DarkThemeColors = {
  background: "#06131C",
  backgroundAlt: "#0D1E2A",
  card: "#102634",
  cardSoft: "#163445",
  textPrimary: "#EBF8FF",
  textSecondary: "#9EC1D4",
  textMuted: "#6D93A8",
  border: "#2A4D61",
  accent: "#34BAD8",
  accentStrong: "#20D2A8",
  accentSoft: "rgba(52,186,216,0.20)",
  textOnAccent: "#04212C",
  danger: "#FF6E6E",
  success: "#4DE3A0",
  warning: "#FFB247",
};

export const LightThemeColors = {
  background: "#F5F8FA",
  backgroundAlt: "#FFFFFF",
  card: "#FFFFFF",
  cardSoft: "#EDF2F7",
  textPrimary: "#1A202C",
  textSecondary: "#4A5568",
  textMuted: "#718096",
  border: "#E2E8F0",
  accent: "#2C9CDB",
  accentStrong: "#2285BC",
  accentSoft: "rgba(44,156,219,0.15)",
  textOnAccent: "#FFFFFF",
  danger: "#E53E3E",
  success: "#38A169",
  warning: "#DD6B20",
};

export const CATEGORY_COLORS = {
  food: "#FF9A5A",
  travel: "#67C7FF",
  shopping: "#FFD36E",
  bills: "#89F2C4",
  others: "#BFD5E2",
};

// Fallbacks for gradual refactor
export const SCREEN_BACKGROUND = "#06131C";
export const SCREEN_BACKGROUND_ALT = "#0D1E2A";
export const CARD_BACKGROUND = "#102634";
export const CARD_BACKGROUND_SOFT = "#163445";
export const TEXT_PRIMARY = "#EBF8FF";
export const TEXT_SECONDARY = "#9EC1D4";
export const TEXT_MUTED = "#6D93A8";
export const BORDER_COLOR = "#2A4D61";
export const ACCENT = "#34BAD8";
export const ACCENT_STRONG = "#20D2A8";
export const ACCENT_SOFT = "rgba(52,186,216,0.20)";
export const TEXT_ON_ACCENT = "#04212C";
export const DANGER = "#FF6E6E";
export const SUCCESS = "#4DE3A0";
export const WARNING = "#FFB247";
