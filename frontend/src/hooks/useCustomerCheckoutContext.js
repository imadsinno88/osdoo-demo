import { useEffect, useState } from "react";
import api from "../services/api";
import { getStoredToken, getStoredUser } from "../utils/authStorage";

function normalizeRole(role) {
  return String(role || "")
    .toLowerCase()
    .replace(/-/g, "_");
}

function hasReadableAuthCookieHint() {
  if (typeof document === "undefined") return false;

  const cookie = String(document.cookie || "");
  return (
    cookie.includes("XSRF-TOKEN=") ||
    cookie.includes("laravel_session=") ||
    cookie.includes("remember_web_")
  );
}

function hasSessionHint() {
  return Boolean(getStoredUser() || getStoredToken() || hasReadableAuthCookieHint());
}

/**
 * For public checkout: detects role=customer via /me and loads saved
 * addresses. Guests (401) and owners get isCustomer=false with no extra
 * requests beyond a single /me attempt.
 *
 * `customerUser` is set only for role=customer (name/email/phone for prefill).
 */
export function useCustomerCheckoutContext() {
  const [sessionLoading, setSessionLoading] = useState(true);
  const [isCustomer, setIsCustomer] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [customerUser, setCustomerUser] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!hasSessionHint()) {
        if (!cancelled) {
          setIsCustomer(false);
          setSavedAddresses([]);
          setCustomerUser(null);
          setSessionLoading(false);
        }
        return;
      }

      try {
        const me = await api.get("/me");
        const user = me?.data?.user;
        if (normalizeRole(user?.role) !== "customer") {
          if (!cancelled) {
            setIsCustomer(false);
            setSavedAddresses([]);
            setCustomerUser(null);
          }
          return;
        }

        if (!cancelled) {
          setIsCustomer(true);
          setCustomerUser({
            id: user?.id,
            name: user?.name ?? "",
            email: user?.email ?? "",
            phone: user?.phone != null ? String(user.phone) : "",
          });
        }

        try {
          const res = await api.get("/addresses");
          const list = res?.data?.addresses;
          if (!cancelled) {
            setSavedAddresses(Array.isArray(list) ? list : []);
          }
        } catch {
          if (!cancelled) setSavedAddresses([]);
        }
      } catch {
        if (!cancelled) {
          setIsCustomer(false);
          setSavedAddresses([]);
          setCustomerUser(null);
        }
      } finally {
        if (!cancelled) setSessionLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { sessionLoading, isCustomer, savedAddresses, customerUser };
}
