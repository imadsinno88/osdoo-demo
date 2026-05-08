import axios from "axios";
import { getStoredToken } from "../utils/authStorage";

const DEV_FALLBACK_BASE = "http://127.0.0.1:8000";

const MISSING_VITE_IN_PROD =
  "Missing VITE_API_BASE_URL. Set it to your Laravel API origin. Rebuild the frontend after changing .env.";

function ensureApiSuffix(base) {
  const noTrailingSlash = String(base).trim().replace(/\/+$/, "");
  if (!noTrailingSlash) {
    return "/api";
  }
  if (noTrailingSlash.endsWith("/api")) {
    return noTrailingSlash;
  }
  return `${noTrailingSlash}/api`;
}

/**
 * JSON API base (…/api) from VITE_API_BASE_URL, e.g. http://127.0.0.1:8000 → …/api.
 * - With env: `/api` is appended once if missing.
 * - Dev, env missing: http://127.0.0.1:8000/api
 * - Production, env missing: throws (no silent same-origin /api).
 */
export function getResolvedApiBase() {
  const fromEnv = String(import.meta.env.VITE_API_BASE_URL ?? "").trim();
  if (fromEnv) {
    return ensureApiSuffix(fromEnv);
  }
  if (import.meta.env.DEV) {
    return ensureApiSuffix(DEV_FALLBACK_BASE);
  }
  throw new Error(MISSING_VITE_IN_PROD);
}

const baseURL = getResolvedApiBase();

/**
 * - `withCredentials: true` so Sanctum / session cookies (when set) are sent.
 * - `Authorization: Bearer` from `localStorage` token (login/register body),
 *   so /me and other API calls work when the server returns a body token
 *   instead of (or in addition to) an HttpOnly cookie.
 */
const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    if (!config.headers) {
      config.headers = {};
    }
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
