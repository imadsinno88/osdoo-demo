import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { setAuthSession } from "../utils/authStorage";
import { syncMe } from "../services/authService";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

function normalizeRole(role) {
  return String(role || "").toLowerCase().replace(/-/g, "_");
}

function getPostLoginPath(user) {
  const role = normalizeRole(user?.role);

  if (role === "admin" || role === "super_admin") {
    return "/admin";
  }

  if (role === "customer") {
    return "/discover";
  }

  return "/dashboard";
}

/**
 * Diner-facing sign-in. Same POST /login + session flow as business login;
 * copy and routing are customer-first. Business login remains at /login.
 */
export default function CustomerLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { platformName, platformLogo } = usePlatformBranding();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const stateFrom = location.state?.from;

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));

    setError("");
    setFieldErrors((prev) => ({
      ...prev,
      [key]: "",
    }));
  }

  function getFieldError(key) {
    const value = fieldErrors?.[key];

    if (Array.isArray(value) && value.length > 0) {
      return value[0];
    }

    if (typeof value === "string") {
      return value;
    }

    return "";
  }

  function resolveDestination(user) {
    const role = normalizeRole(user?.role);
    if (
      role === "customer" &&
      typeof stateFrom === "string" &&
      stateFrom.startsWith("/") &&
      !stateFrom.startsWith("//")
    ) {
      return stateFrom;
    }
    return getPostLoginPath(user);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setFieldErrors({});

    try {
      const response = await api.post("/login", {
        email: form.email.trim(),
        password: form.password,
      });

      const user = response?.data?.user || null;
      const restaurant = response?.data?.restaurant || user?.restaurant || null;
      const token = response?.data?.token || null;

      setAuthSession({ user, restaurant, token });

      let resolvedUser = user;

      try {
        const synced = await syncMe();
        resolvedUser = synced?.user || user;
      } catch (syncError) {
        console.warn("Post-login me sync failed, using login payload.", syncError);
      }

      navigate(resolveDestination(resolvedUser), { replace: true });
    } catch (err) {
      console.error("Login failed:", err);

      const validationErrors = err?.response?.data?.errors || {};
      const firstMessage =
        typeof err?.response?.data?.message === "string"
          ? err.response.data.message
          : Object.values(validationErrors)?.flat?.()?.[0] ||
            "Login failed. Please check your credentials.";

      setError(firstMessage);
      setFieldErrors(validationErrors);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="border-b border-slate-100/80 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/50 px-4 py-6 sm:py-7">
        <div className="mx-auto max-w-md">
          <div className="flex items-center gap-3">
            {platformLogo ? (
              <img
                src={platformLogo}
                alt={`${platformName} logo`}
                className="h-9 w-9 rounded-xl border border-slate-100 bg-white object-contain p-1"
              />
            ) : null}
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-500">
              {platformName}
            </p>
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Sign in
          </h1>
          <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">
            Track your orders, save addresses, and checkout faster
          </p>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="you@email.com"
                  autoComplete="email"
                  className={`osdoo-app-input ${
                    getFieldError("email") ? "osdoo-app-input--error" : ""
                  }`}
                />
                {getFieldError("email") ? (
                  <p className="mt-2 text-xs font-semibold text-red-500">
                    {getFieldError("email")}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label className="block text-sm font-bold text-slate-800">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="osdoo-app-link text-[var(--color-primary)] hover:text-[var(--color-secondary)]"
                  >
                    Forgot?
                  </Link>
                </div>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  placeholder="Your password"
                  autoComplete="current-password"
                  className={`osdoo-app-input ${
                    getFieldError("password") ? "osdoo-app-input--error" : ""
                  }`}
                />
                {getFieldError("password") ? (
                  <p className="mt-2 text-xs font-semibold text-red-500">
                    {getFieldError("password")}
                  </p>
                ) : null}
              </div>

              {error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="osdoo-app-cta"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-600">
                <span className="text-slate-500">New here?</span>{" "}
                <Link
                  to="/register/customer"
                  className="font-bold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                >
                  Create account
                </Link>
              </p>
              <p className="text-xs text-slate-500">
                Business owner?{" "}
                <Link
                  to="/login"
                  className="font-semibold text-slate-600 underline decoration-slate-200 underline-offset-2 hover:text-slate-900"
                >
                  Business login
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

