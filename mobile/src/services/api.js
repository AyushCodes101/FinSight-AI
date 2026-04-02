import axios from "axios";

import { API_BASE_URL, API_BASE_URL_CANDIDATES } from "../utils/constants";

const REQUEST_TIMEOUT_MS = 12000;
const OCR_TIMEOUT_MS = 60000;
const NETWORK_ERROR_HINT =
  "Set mobile/.env.local: EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LAN_IP>:8000. For Android emulator, run `adb reverse tcp:8000 tcp:8000` and use http://127.0.0.1:8000. If you use a dev build, rebuild after enabling cleartext HTTP in app.json.";
let activeBaseUrl = API_BASE_URL;
let authToken = "";
const apiClients = new Map();

const getClient = (baseURL) => {
  if (!apiClients.has(baseURL)) {
    apiClients.set(
      baseURL,
      axios.create({
        baseURL,
        timeout: REQUEST_TIMEOUT_MS,
      })
    );
  }
  return apiClients.get(baseURL);
};

const isTimeoutError = (error) =>
  error?.code === "ECONNABORTED"
  || error?.name === "AbortError"
  || /timeout/i.test(error?.message || "");

const isNetworkError = (error) =>
  error?.code === "ERR_NETWORK"
  || error?.code === "ENETUNREACH"
  || error?.code === "EHOSTUNREACH"
  || /network request failed|failed to fetch|network error/i.test(error?.message || "");

const parseFastApiDetail = (detail) => {
  if (!Array.isArray(detail)) {
    return "";
  }

  const parsed = detail
    .map((item) => {
      if (!item || typeof item !== "object") {
        return "";
      }
      const message = item.msg || "";
      const location = Array.isArray(item.loc) ? item.loc.join(".") : "";
      if (message && location) {
        return `${message} (${location})`;
      }
      return message || location;
    })
    .filter(Boolean);

  return parsed.join(", ");
};

const formatApiError = (error, baseURL) => {
  const detail = error.response?.data?.detail;
  const parsedDetail = parseFastApiDetail(detail) || detail;

  if (isTimeoutError(error)) {
    return new Error(
      `Request timed out while contacting ${baseURL}. Receipt OCR can take longer; keep backend running and retry.`
    );
  }

  if (isNetworkError(error)) {
    return new Error(`Network Error: cannot reach backend at ${baseURL}. ${NETWORK_ERROR_HINT}`);
  }

  const fallback = error.message || "Request failed.";
  return new Error(parsedDetail || fallback);
};

const withAuthConfig = (config = {}) => {
  if (!authToken) {
    return config;
  }
  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      Authorization: `Bearer ${authToken}`,
    },
  };
};

const runWithFallback = async (requestFactory) => {
  const orderedBaseUrls = [activeBaseUrl, ...API_BASE_URL_CANDIDATES.filter((url) => url !== activeBaseUrl)];
  const attempted = [];
  let lastError = null;

  for (const baseURL of orderedBaseUrls) {
    attempted.push(baseURL);
    const client = getClient(baseURL);

    try {
      const response = await requestFactory(client, baseURL);
      activeBaseUrl = baseURL;
      return response.data;
    } catch (error) {
      if (isTimeoutError(error)) {
        throw formatApiError(error, baseURL);
      }
      if (!isNetworkError(error)) {
        throw formatApiError(error, baseURL);
      }
      lastError = formatApiError(error, baseURL);
    }
  }

  throw new Error(
    `${lastError?.message || "Network Error"} | Tried: ${attempted.join(" , ")}`
  );
};

export const setAuthToken = (token) => {
  authToken = token || "";
};

export const addExpense = async (payload) =>
  runWithFallback((client) => client.post("/add-expense", payload, withAuthConfig()));

export const deleteExpense = async (expenseId, userId) =>
  runWithFallback((client) =>
    client.delete(`/delete-expense/${expenseId}`, withAuthConfig({ params: { user_id: userId } }))
  );

export const getExpenses = async (userId) =>
  runWithFallback((client) => client.get(`/get-expenses/${userId}`, withAuthConfig()));

export const getInsights = async (userId) =>
  runWithFallback((client) => client.get(`/get-insights/${userId}`, withAuthConfig()));

export const setBudget = async (payload) =>
  runWithFallback((client) => client.post("/set-budget", payload, withAuthConfig()));

export const getBudget = async (userId) =>
  runWithFallback((client) => client.get(`/get-budget/${userId}`, withAuthConfig()));

export const requestOtp = async (payload) =>
  runWithFallback((client) => client.post("/auth/request-otp", payload));

export const verifyOtp = async (payload) =>
  runWithFallback((client) => client.post("/auth/verify-otp", payload));

export const googleLogin = async (payload) =>
  runWithFallback((client) => client.post("/auth/google-login", payload));

export const logout = async () =>
  runWithFallback((client) => client.post("/auth/logout", {}, withAuthConfig()));

export const deleteAccount = async () =>
  runWithFallback((client) => client.post("/auth/delete-account", {}, withAuthConfig()));

export const getCurrentUser = async () =>
  runWithFallback((client) => client.get("/auth/me", withAuthConfig()));

export const extractReceipt = async (asset) => {
  if (!asset?.uri) {
    throw new Error("Receipt image is required.");
  }

  const inferMimeType = () => {
    if (typeof asset.mimeType === "string" && asset.mimeType.includes("/")) {
      return asset.mimeType;
    }

    const normalizedUri = String(asset.uri).toLowerCase();
    if (normalizedUri.endsWith(".png")) {
      return "image/png";
    }
    if (normalizedUri.endsWith(".webp")) {
      return "image/webp";
    }
    if (normalizedUri.endsWith(".heic") || normalizedUri.endsWith(".heif")) {
      return "image/heic";
    }
    return "image/jpeg";
  };

  const receiptFile = {
    uri: asset.uri,
    name: asset.fileName || `receipt-${Date.now()}.jpg`,
    type: inferMimeType(),
  };

  const postReceiptWithFetch = async (baseURL) => {
    const requestFormData = new FormData();
    requestFormData.append("file", receiptFile);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), OCR_TIMEOUT_MS);
    try {
      const response = await fetch(`${baseURL}/extract-receipt`, {
        method: "POST",
        body: requestFormData,
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = payload?.detail;
        const parsedDetail = parseFastApiDetail(detail) || (typeof detail === "string" ? detail : "");
        throw new Error(parsedDetail || `Request failed with status ${response.status}.`);
      }
      return { data: payload };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  return runWithFallback(async (_, baseURL) => postReceiptWithFetch(baseURL));
};
