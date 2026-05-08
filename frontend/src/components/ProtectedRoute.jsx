import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";
import MaintenancePage from "../pages/MaintenancePage";
import { extractMaintenancePayload } from "../utils/maintenance";
import {
  clearAuthSession,
  setAuthSession,
} from "../utils/authStorage";

export default function ProtectedRoute({
  children,
  allowedRoles = [],
  /** Where to send users who are not logged in (401). Defaults to business login. */
  unauthenticatedRedirect = "/login",
}) {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [redirectTo, setRedirectTo] = useState(unauthenticatedRedirect);
  const [maintenance, setMaintenance] = useState(null);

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

    if (normalizedRole === "customer") {
      return "/discover";
    }

    if (normalizedRole === "owner") {
      return "/dashboard";
    }

    if (normalizedRole === "driver") {
      return "/driver";
    }

    return "/login";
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
      // `/me` is the source of truth; axios adds Bearer when a stored token
      // exists, and `withCredentials` may still send session cookies.
      try {
        const response = await api.get("/me");
        if (mounted) {
          setMaintenance(null);
        }

        const restoredUser = response?.data?.user || null;
        const restoredRestaurant = response?.data?.restaurant || null;

        if (!restoredUser) {
          safeClearAuthSession();

          if (mounted) {
            setRedirectTo(unauthenticatedRedirect);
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
          user: restoredUser,
          restaurant: restoredRestaurant,
        });

        if (mounted) {
          setAuthorized(true);
          setLoading(false);
        }
      } catch (error) {
        const status = error?.response?.status;
        const msg = String(error?.response?.data?.message || "");
        const maintenancePayload = extractMaintenancePayload(error);

        if (maintenancePayload) {
          if (mounted) {
            setMaintenance(maintenancePayload);
            setAuthorized(false);
            setLoading(false);
          }
          return;
        }

        if (
          status === 403 &&
          msg.toLowerCase().includes("under review")
        ) {
          if (mounted) {
            setRedirectTo("/account-under-review");
            setAuthorized(false);
            setLoading(false);
          }
          return;
        }

        if (status !== 401) {
          console.error("ProtectedRoute restore failed:", error);
        }

        safeClearAuthSession();

        if (mounted) {
          setRedirectTo(unauthenticatedRedirect);
          setAuthorized(false);
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      mounted = false;
    };
  }, [allowedRoles, unauthenticatedRedirect]);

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

  if (maintenance) {
    const normalizedAllowedRole = normalizeRole(allowedRoles[0] || "public");
    return (
      <MaintenancePage
        maintenance={maintenance}
        context={normalizedAllowedRole}
      />
    );
  }

  if (!authorized) {
    return <Navigate to={redirectTo} replace />;
  }

  return children;
}
