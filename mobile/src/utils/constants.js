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
