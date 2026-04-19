const memorySession = {
  token: "",
  user: null,
  restaurant: null,
};

function isSecurityError(error) {
  const name = String(error?.name || "").toLowerCase();
  return name === "securityerror" || name === "quotaexceedederror";
}

function safeStorageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    if (isSecurityError(error)) {
      return null;
    }
    console.error(`authStorage getItem failed for key "${key}":`, error);
    return null;
  }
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

function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage setItem failed for key "${key}":`, error);
    }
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

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    if (!isSecurityError(error)) {
      console.error(`authStorage removeItem failed for key "${key}":`, error);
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

function safeParseJson(raw, fallback = null) {
  if (!raw) return fallback;

  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error("authStorage JSON parse failed:", error);
    return fallback;
  }
}

export function getStoredToken() {
  return (
    safeStorageGet("token") ||
    safeStorageGet("osdoo_token") ||
    safeSessionGet("token") ||
    safeSessionGet("osdoo_token") ||
    memorySession.token ||
    ""
  );
}

export function getStoredUser() {
  const raw =
    safeStorageGet("user") ||
    safeStorageGet("osdoo_user") ||
    safeSessionGet("user") ||
    safeSessionGet("osdoo_user");
  return safeParseJson(raw, memorySession.user);
}

export function getStoredRestaurant() {
  const raw = safeStorageGet("restaurant") || safeSessionGet("restaurant");
  return safeParseJson(raw, memorySession.restaurant);
}

export function hasValidStoredSession() {
  const token = getStoredToken();
  const user = getStoredUser();
  return Boolean(token && user);
}

export function setAuthSession({ token, user, restaurant }) {
  if (token) {
    memorySession.token = token;
    safeStorageSet("token", token);
    safeStorageSet("osdoo_token", token);
    safeSessionSet("token", token);
    safeSessionSet("osdoo_token", token);
  }

  if (user) {
    memorySession.user = user;
    const serializedUser = JSON.stringify(user);
    safeStorageSet("user", serializedUser);
    safeStorageSet("osdoo_user", serializedUser);
    safeSessionSet("user", serializedUser);
    safeSessionSet("osdoo_user", serializedUser);

    if (user?.restaurant_id) {
      safeStorageSet("restaurant_id", String(user.restaurant_id));
      safeSessionSet("restaurant_id", String(user.restaurant_id));
    }
  }

  if (restaurant) {
    memorySession.restaurant = restaurant;
    safeStorageSet("restaurant", JSON.stringify(restaurant));
    safeSessionSet("restaurant", JSON.stringify(restaurant));
  }
}

export function patchStoredSession({ user, restaurant }) {
  const token = getStoredToken();

  setAuthSession({
    token,
    user: user || getStoredUser(),
    restaurant: restaurant || getStoredRestaurant(),
  });
}

export function clearAuthSession() {
  memorySession.token = "";
  memorySession.user = null;
  memorySession.restaurant = null;

  safeStorageRemove("token");
  safeStorageRemove("osdoo_token");
  safeStorageRemove("user");
  safeStorageRemove("osdoo_user");
  safeStorageRemove("restaurant");
  safeStorageRemove("restaurant_id");
  safeSessionRemove("token");
  safeSessionRemove("osdoo_token");
  safeSessionRemove("user");
  safeSessionRemove("osdoo_user");
  safeSessionRemove("restaurant");
  safeSessionRemove("restaurant_id");
}