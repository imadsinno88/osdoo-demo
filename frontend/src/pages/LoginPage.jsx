import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
    return "/account";
  }

  if (role === "driver") {
    return "/driver";
  }

  return "/dashboard";
}

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@osdoo.demo" },
  { label: "Restaurant Owner", email: "owner@osdoo.demo" },
  { label: "Grocery Owner", email: "grocery@osdoo.demo" },
  { label: "Driver", email: "driver@osdoo.demo" },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { platformName, platformLogo } = usePlatformBranding();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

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

  function useDemoAccount(email) {
    setForm({
      email,
      password: "Demo1234!",
    });
    setError("");
    setFieldErrors({});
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
        if (synced?.pendingReview) {
          const r = String(synced?.user?.role || user?.role || "");
          if (r.toLowerCase().replace(/-/g, "_") === "owner") {
            navigate("/account-under-review", { replace: true });
            return;
          }
        }
        resolvedUser = synced?.user || user;
      } catch (syncError) {
        console.warn("Post-login me sync failed, using login payload.", syncError);
      }

      navigate(getPostLoginPath(resolvedUser), { replace: true });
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
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-3 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)] lg:grid-cols-[0.95fr_1.05fr]">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white sm:p-10">
            <div className="flex items-center gap-3">
              {platformLogo ? (
                <img
                  src={platformLogo}
                  alt={`${platformName} logo`}
                  className="h-9 w-9 rounded-xl bg-white/10 object-contain p-1"
                />
              ) : null}
              <p className="text-xs font-black uppercase tracking-[0.28em] text-[color:var(--color-primary)]/80">
                {platformName}
              </p>
            </div>

            <h1 className="mt-4 text-2xl font-black leading-tight sm:text-4xl">
              Welcome back
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
              Sign in to your owner dashboard and run your business on {platformName}.
            </p>

            <ul className="mt-6 space-y-2.5 text-sm font-semibold text-slate-200">
              {["Live orders", "Multi-restaurant ready", "Real-time dashboard"].map(
                (line) => (
                  <li key={line} className="flex items-center gap-2">
                    <span
                      className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                      aria-hidden
                    />
                    {line}
                  </li>
                )
              )}
            </ul>

            <div className="mt-8 space-y-1.5 text-xs text-slate-400">
              <p>
                New to {platformName}?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-slate-200 underline underline-offset-2 hover:text-white"
                >
                  Create account
                </Link>
              </p>
              <p>
                Ordering as a customer?{" "}
                <Link
                  to="/register/customer"
                  className="font-semibold text-slate-200 underline underline-offset-2 hover:text-white"
                >
                  Diner sign up
                </Link>
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-xl">
              <div className="mb-5">
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                  Business login
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Use your business email to continue.
                </p>
              </div>

              <div className="mb-5 rounded-2xl border border-teal-100 bg-teal-50/80 p-4">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">
                  Public demo access
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => useDemoAccount(account.email)}
                      className="rounded-xl border border-white bg-white px-3 py-2 text-left text-xs font-bold text-slate-700 shadow-sm transition hover:border-teal-200 hover:text-slate-950"
                    >
                      <span className="block text-slate-900">{account.label}</span>
                      <span className="block truncate font-semibold text-slate-500">
                        {account.email}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs font-semibold text-teal-800">
                  Password: Demo1234! Demo mode blocks destructive actions.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="owner@business.com"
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
                      className="osdoo-app-link"
                    >
                      Forgot?
                    </Link>
                  </div>

                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder="Enter your password"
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
                  className="osdoo-app-cta osdoo-app-cta--quiet"
                >
                  {loading ? "Signing in..." : "Log in"}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-slate-500">
                Don&apos;t have an account?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-slate-800 underline decoration-slate-200 underline-offset-2 hover:text-slate-900"
                >
                  Create your business
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


