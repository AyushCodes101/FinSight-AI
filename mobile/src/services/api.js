import axios from "axios";

import { API_BASE_URL, API_BASE_URL_CANDIDATES } from "../utils/constants";

const REQUEST_TIMEOUT_MS = 12000;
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
        headers: {
          "Content-Type": "application/json",
        },
      })
    );
  }
  return apiClients.get(baseURL);
};

const isNetworkError = (error) => error?.code === "ERR_NETWORK" || !error?.response;

const formatApiError = (error, baseURL) => {
  const detail = error.response?.data?.detail;
  const parsedDetail = Array.isArray(detail) ? detail.join(", ") : detail;

  if (isNetworkError(error)) {
    return new Error(`Network Error: cannot reach backend at ${baseURL}`);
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
      const response = await requestFactory(client);
      activeBaseUrl = baseURL;
      return response.data;
    } catch (error) {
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

export const getCurrentUser = async () =>
  runWithFallback((client) => client.get("/auth/me", withAuthConfig()));

export const extractReceipt = async (asset) => {
  if (!asset?.uri) {
    throw new Error("Receipt image is required.");
  }

  const formData = new FormData();
  formData.append("file", {
    uri: asset.uri,
    name: asset.fileName || `receipt-${Date.now()}.jpg`,
    type: asset.mimeType || "image/jpeg",
  });

  return runWithFallback((client) =>
    client.post("/extract-receipt", formData, withAuthConfig({
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }))
  );
};
