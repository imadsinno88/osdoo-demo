import axios from "axios";
import { getStoredToken } from "../utils/authStorage";

function normalizeApiBaseUrl(rawBaseUrl) {
  const fallback = "http://127.0.0.1:8000/api";
  const source = String(rawBaseUrl || fallback).trim();
  const noTrailingSlash = source.replace(/\/+$/, "");

  if (noTrailingSlash.endsWith("/api")) {
    return noTrailingSlash;
  }

  return `${noTrailingSlash}/api`;
}

const baseURL = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

const api = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;