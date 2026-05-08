/**
 * authStorage
 * -----------
 * UI metadata (user, restaurant) in sessionStorage. The API bearer token is
 * stored under `token` in localStorage and sent on requests via
 * `Authorization: Bearer` (see `api.js`). `withCredentials` remains enabled
 * for cookie-based Sanctum when the backend also sets cookies.
 */

/** API bearer token (Sanctum); persisted so axios can send Authorization after refresh. */
export const AUTH_TOKEN_STORAGE_KEY = "token";

const memorySession = {
  user: null,
  restaurant: null,
};

function isSecurityError(error) {
  const name = String(error?.name || "").toLowerCase();
  return name === "securityerror" || name === "quotaexceedederror";
}

function safeSessionGet(key) {
  try {
    return sessionStorage.getItem(key);
  } catch (error) {
    if (isSecurityError(error)) {
      return null;
    }
    console.error(`authStorage session getItem failed for key "${key}":`, error);
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage session setItem failed for key "${key}":`, error);
    }
  }
}

function safeSessionRemove(key) {
  try {
    sessionStorage.removeItem(key);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(
        `authStorage session removeItem failed for key "${key}":`,
        error
      );
    }
  }
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage localStorage removeItem failed for key "${key}":`, error);
    }
  }
}

function safeLocalGetString(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage localStorage getItem failed for key "${key}":`, error);
    }
    return null;
  }
}

function safeLocalSetString(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage localStorage setItem failed for key "${key}":`, error);
    }
  }
}

function safeParseJson(raw, fallback = null) {
  if (!raw) return fallback;

  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error("authStorage JSON parse failed:", error);
    return fallback;
  }
}

/**
 * Remove any token that a previous build of the app might have written to
 * localStorage or sessionStorage. This runs on every getter so that we
 * aggressively clean up legacy state the first time the new code loads.
 * The canonical `token` key is the active API bearer; do not remove it here.
 */
function purgeLegacyTokens() {
  const legacyTokenKeys = ["osdoo_token"];

  legacyTokenKeys.forEach((key) => {
    safeStorageRemove(key);
    safeSessionRemove(key);
  });

  const legacyLocalKeys = ["user", "osdoo_user", "restaurant", "restaurant_id"];
  legacyLocalKeys.forEach((key) => {
    safeStorageRemove(key);
  });
}

/**
 * Sanctum API token for `Authorization: Bearer` (also sent with cookies when
 * `withCredentials` is enabled). Sourced from login/register responses and
 * kept across reloads in localStorage.
 */
export function getStoredToken() {
  purgeLegacyTokens();
  const raw = safeLocalGetString(AUTH_TOKEN_STORAGE_KEY);
  const t = String(raw || "").trim();
  return t;
}

export function getStoredUser() {
  purgeLegacyTokens();

  const raw = safeSessionGet("user");
  return safeParseJson(raw, memorySession.user);
}

export function getStoredRestaurant() {
  purgeLegacyTokens();

  const raw = safeSessionGet("restaurant");
  return safeParseJson(raw, memorySession.restaurant);
}

export function hasValidStoredSession() {
  return Boolean(getStoredUser());
}

function applyAuthTokenFromSessionPayload(token) {
  if (typeof token === "string" && String(token).trim()) {
    safeLocalSetString(AUTH_TOKEN_STORAGE_KEY, String(token).trim());
  }
}

export function setAuthSession({ user, restaurant, token } = {}) {
  purgeLegacyTokens();

  applyAuthTokenFromSessionPayload(token);

  if (user) {
    memorySession.user = user;
    safeSessionSet("user", JSON.stringify(user));

    if (user?.restaurant_id) {
      safeSessionSet("restaurant_id", String(user.restaurant_id));
    }
  }

  if (restaurant) {
    memorySession.restaurant = restaurant;
    safeSessionSet("restaurant", JSON.stringify(restaurant));
  }
}

export function patchStoredSession({ user, restaurant } = {}) {
  setAuthSession({
    user: user || getStoredUser(),
    restaurant: restaurant || getStoredRestaurant(),
  });
}

export function clearAuthSession() {
  memorySession.user = null;
  memorySession.restaurant = null;

  purgeLegacyTokens();

  safeStorageRemove(AUTH_TOKEN_STORAGE_KEY);
  safeSessionRemove(AUTH_TOKEN_STORAGE_KEY);

  safeSessionRemove("user");
  safeSessionRemove("restaurant");
  safeSessionRemove("restaurant_id");
}
