import api from "./api";
import { extractMaintenancePayload } from "../utils/maintenance";
import {
  clearAuthSession,
  getStoredRestaurant,
  getStoredUser,
  hasValidStoredSession,
  setAuthSession,
} from "../utils/authStorage";

/**
 * Ask the backend who we are (Bearer from stored token and/or auth cookies).
 * On 401, cached UI metadata is cleared.
 */
export async function syncMe() {
  try {
    const response = await api.get("/me");
    const user = response?.data?.user || null;
    const restaurant = response?.data?.restaurant || null;

    if (!user) {
      clearAuthSession();
      return null;
    }

    setAuthSession({ user, restaurant });

    return { user, restaurant };
  } catch (error) {
    if (error?.response?.status === 401) {
      clearAuthSession();
      return null;
    }
    const msg = String(error?.response?.data?.message || "");
    if (
      error?.response?.status === 403 &&
      msg.toLowerCase().includes("under review")
    ) {
      return {
        pendingReview: true,
        user: getStoredUser(),
        restaurant: getStoredRestaurant(),
      };
    }
    throw error;
  }
}

export async function ensureRestoredSession() {
  try {
    return await syncMe();
  } catch (error) {
    const maintenance = extractMaintenancePayload(error);
    if (maintenance) {
      return { maintenance };
    }

    console.error("Session restore failed:", error);
    clearAuthSession();
    return null;
  }
}

export async function logoutSession() {
  try {
    if (hasValidStoredSession()) {
      await api.post("/logout");
    } else {
      await api.post("/logout").catch(() => {});
    }
  } catch (error) {
    console.warn("Logout API failed, clearing local session anyway.", error);
  } finally {
    clearAuthSession();
  }
}
