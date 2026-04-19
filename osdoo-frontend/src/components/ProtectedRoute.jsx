import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";
import {
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  getStoredRestaurant,
  setAuthSession,
} from "../utils/authStorage";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [redirectTo, setRedirectTo] = useState("/login");

  function normalizeRole(role) {
    return String(role || "").toLowerCase().replace(/-/g, "_");
  }

  function isRoleAllowed(role) {
    const normalizedRole = normalizeRole(role);
    const normalizedAllowedRoles = allowedRoles.map(normalizeRole);

    return (
      normalizedAllowedRoles.length === 0 ||
      normalizedAllowedRoles.includes(normalizedRole)
    );
  }

  function getDefaultPathForRole(role) {
    const normalizedRole = normalizeRole(role);

    if (normalizedRole === "admin" || normalizedRole === "super_admin") {
      return "/admin";
    }

    if (normalizedRole === "owner") {
      return "/dashboard";
    }

    return "/login";
  }

  function safeGetStoredSession() {
    try {
      return {
        token: getStoredToken(),
        user: getStoredUser(),
        restaurant: getStoredRestaurant(),
      };
    } catch (error) {
      console.error("ProtectedRoute storage read failed:", error);
      return {
        token: "",
        user: null,
        restaurant: null,
      };
    }
  }

  function safeSetAuthSession(session) {
    try {
      setAuthSession(session);
    } catch (error) {
      console.error("ProtectedRoute storage write failed:", error);
    }
  }

  function safeClearAuthSession() {
    try {
      clearAuthSession();
    } catch (error) {
      console.error("ProtectedRoute storage clear failed:", error);
    }
  }

  useEffect(() => {
    let mounted = true;

    async function restoreSession() {
      try {
        const { token, user, restaurant } = safeGetStoredSession();

        if (!token) {
          if (mounted) {
            setRedirectTo("/login");
            setAuthorized(false);
            setLoading(false);
          }
          return;
        }

        if (user) {
          if (!isRoleAllowed(user.role)) {
            if (mounted) {
              setRedirectTo(getDefaultPathForRole(user.role));
              setAuthorized(false);
              setLoading(false);
            }
            return;
          }

          if (mounted) {
            safeSetAuthSession({ token, user, restaurant });
            setAuthorized(true);
            setLoading(false);
          }
          return;
        }

        const response = await api.get("/me");

        const restoredUser = response?.data?.user || null;
        const restoredRestaurant = response?.data?.restaurant || null;

        if (!restoredUser) {
          safeClearAuthSession();

          if (mounted) {
            setRedirectTo("/login");
            setAuthorized(false);
            setLoading(false);
          }
          return;
        }

        if (!isRoleAllowed(restoredUser.role)) {
          if (mounted) {
            setRedirectTo(getDefaultPathForRole(restoredUser.role));
            setAuthorized(false);
            setLoading(false);
          }
          return;
        }

        safeSetAuthSession({
          token,
          user: restoredUser,
          restaurant: restoredRestaurant,
        });

        if (mounted) {
          setAuthorized(true);
          setLoading(false);
        }
      } catch (error) {
        console.error("ProtectedRoute restore failed:", error);
        safeClearAuthSession();

        if (mounted) {
          setRedirectTo("/login");
          setAuthorized(false);
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      mounted = false;
    };
  }, [allowedRoles]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-4">
          <div className="h-16 rounded-3xl bg-white" />
          <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
            <div className="h-[80vh] rounded-3xl bg-white" />
            <div className="space-y-4">
              <div className="h-40 rounded-3xl bg-white" />
              <div className="h-80 rounded-3xl bg-white" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return <Navigate to={redirectTo} replace />;
  }

  return children;
}