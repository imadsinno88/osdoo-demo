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

  return "/dashboard";
}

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

      const token = response?.data?.token || "";
      const user = response?.data?.user || null;
      const restaurant = response?.data?.restaurant || user?.restaurant || null;

      setAuthSession({
        token,
        user,
        restaurant,
      });

      let resolvedUser = user;

      try {
        const synced = await syncMe();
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
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid overflow-hidden rounded-[36px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)] lg:grid-cols-[0.95fr_1.05fr]">
          <div className="bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_45%),linear-gradient(135deg,#0F172A,#111827)] p-8 text-white sm:p-10">
            <div className="flex items-center gap-3">
              {platformLogo ? (
                <img
                  src={platformLogo}
                  alt={`${platformName} logo`}
                  className="h-9 w-9 rounded-xl bg-white/10 object-contain p-1"
                />
              ) : null}
              <p className="text-xs font-black uppercase tracking-[0.28em] text-teal-200/90">
                {platformName}
              </p>
            </div>

            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">
              Welcome back
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-200 sm:text-base">
              Sign in to manage your restaurant, track orders, monitor customers,
              configure payments, and continue growing your {platformName} workspace.
            </p>

            <div className="mt-8 space-y-4">
              <div className="rounded-[24px] border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-sm font-black">Everything in one place</p>
                <p className="mt-1 text-sm text-slate-200">
                  Orders, customers, payments, QR menu, and restaurant settings.
                </p>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-sm font-black">Owner-first workflow</p>
                <p className="mt-1 text-sm text-slate-200">
                  Your login is linked to your restaurant and dashboard context.
                </p>
              </div>
            </div>

            <div className="mt-10 text-sm text-slate-300">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-extrabold text-white underline underline-offset-4"
              >
                Create one
              </Link>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-xl">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                  Login
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Enter your email and password to access your dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="owner@restaurant.com"
                    className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                      getFieldError("email")
                        ? "border-red-300 focus:ring-red-100"
                        : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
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
                      className="text-xs font-bold text-slate-500 underline underline-offset-4"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder="Enter your password"
                    className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                      getFieldError("password")
                        ? "border-red-300 focus:ring-red-100"
                        : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
                    }`}
                  />
                  {getFieldError("password") ? (
                    <p className="mt-2 text-xs font-semibold text-red-500">
                      {getFieldError("password")}
                    </p>
                  ) : null}
                </div>

                {error ? (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
                    {error}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className={`inline-flex w-full items-center justify-center rounded-2xl px-5 py-3.5 text-sm font-extrabold text-white transition ${
                    loading
                      ? "cursor-not-allowed bg-slate-300"
                      : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
                  }`}
                >
                  {loading ? "Signing in..." : "Login"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-500">
                Don&apos;t have an account?{" "}
                <Link
                  to="/register"
                  className="font-extrabold text-slate-900 underline underline-offset-4"
                >
                  Register here
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
