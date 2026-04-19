import api from "./api";
import {
  clearAuthSession,
  getStoredRestaurant,
  getStoredToken,
  getStoredUser,
  hasValidStoredSession,
  patchStoredSession,
  setAuthSession,
} from "../utils/authStorage";

export async function syncMe() {
  const token = getStoredToken();

  if (!token) {
    clearAuthSession();
    return null;
  }

  const response = await api.get("/me");
  const user = response?.data?.user || null;
  const restaurant = response?.data?.restaurant || null;

  if (!user) {
    clearAuthSession();
    return null;
  }

  setAuthSession({
    token,
    user,
    restaurant,
  });

  return {
    user,
    restaurant,
  };
}

export async function ensureRestoredSession() {
  const token = getStoredToken();
  const user = getStoredUser();
  const restaurant = getStoredRestaurant();

  if (!token) {
    clearAuthSession();
    return null;
  }

  if (user) {
    if (!restaurant || !user?.restaurant_id) {
      try {
        const synced = await syncMe();
        return synced;
      } catch (error) {
        console.error("Session sync failed:", error);
        clearAuthSession();
        return null;
      }
    }

    patchStoredSession({ user, restaurant });
    return { user, restaurant };
  }

  try {
    return await syncMe();
  } catch (error) {
    console.error("Session restore failed:", error);
    clearAuthSession();
    return null;
  }
}

export async function logoutSession() {
  try {
    if (hasValidStoredSession()) {
      await api.post("/logout");
    }
  } catch (error) {
    console.warn("Logout API failed, clearing local session anyway.", error);
  } finally {
    clearAuthSession();
  }
}