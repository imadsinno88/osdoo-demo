import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { setAuthSession } from "../utils/authStorage";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import {
  BUSINESS_MODES,
  BUSINESS_MODE_OPTIONS,
  normalizeBusinessMode,
} from "../utils/businessMode";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { platformName, platformLogo } = usePlatformBranding();

  const [form, setForm] = useState({
    name: "",
    restaurant_name: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
    business_mode: BUSINESS_MODES.RESTAURANT,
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

  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setFieldErrors({});

    try {
      const response = await api.post("/register", {
        name: form.name.trim(),
        restaurant_name: form.restaurant_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
        business_mode: normalizeBusinessMode(form.business_mode),
      });

      const user = response?.data?.user || null;
      const restaurant = response?.data?.restaurant || null;
      const token = response?.data?.token || null;

      setAuthSession({ user, restaurant, token });

      navigate("/dashboard");
    } catch (err) {
      console.error("Register failed:", err);

      const validationErrors = err?.response?.data?.errors || {};
      const firstMessage =
        typeof err?.response?.data?.message === "string"
          ? err.response.data.message
          : Object.values(validationErrors)?.flat?.()?.[0] ||
            "Failed to create account.";

      setError(firstMessage);
      setFieldErrors(validationErrors);
    } finally {
      setLoading(false);
    }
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
              Start your business
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
              One account for your store, team, and {platformName} workspace.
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

            <div className="mt-8 text-xs text-slate-400">
              Already registered?{" "}
              <Link
                to="/login"
                className="font-semibold text-slate-200 underline underline-offset-2 hover:text-white"
              >
                Business login
              </Link>
            </div>
          </div>

          <div className="p-4 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-xl">
              <div className="mb-5">
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                  Create business account
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  A few details to get your store online.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Full name
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="Enter your full name"
                      className={`osdoo-app-input ${
                        getFieldError("name") ? "osdoo-app-input--error" : ""
                      }`}
                    />
                    {getFieldError("name") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("name")}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Business name
                    </label>
                    <input
                      type="text"
                      value={form.restaurant_name}
                      onChange={(e) =>
                        updateField("restaurant_name", e.target.value)
                      }
                      placeholder="Enter business name"
                      className={`osdoo-app-input ${
                        getFieldError("restaurant_name")
                          ? "osdoo-app-input--error"
                          : ""
                      }`}
                    />
                    {getFieldError("restaurant_name") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("restaurant_name")}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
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
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="03 123 456"
                      className={`osdoo-app-input ${
                        getFieldError("phone") ? "osdoo-app-input--error" : ""
                      }`}
                    />
                    {getFieldError("phone") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("phone")}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <label className="block text-sm font-bold text-slate-800">
                      Business type
                    </label>
                    <span className="text-xs font-semibold text-slate-400">
                      You can change this later in Settings
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Business type"
                    className="grid gap-3 sm:grid-cols-3"
                  >
                    {BUSINESS_MODE_OPTIONS.map((option) => {
                      const isSelected = form.business_mode === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() =>
                            updateField("business_mode", option.value)
                          }
                          className={`group relative flex h-full flex-col items-start rounded-2xl border px-4 py-3.5 text-left transition ${
                            isSelected
                              ? "border-red-500 bg-red-50 shadow-[0_8px_24px_rgba(239,68,68,0.15)]"
                              : "border-slate-200 bg-white hover:border-[color:var(--color-primary)]/40 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`mb-3 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 transition ${
                              isSelected
                                ? "border-red-500 bg-[var(--color-primary)]"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {isSelected ? (
                              <span className="h-2 w-2 rounded-full bg-white" />
                            ) : null}
                          </span>

                          <span
                            className={`text-sm font-extrabold ${
                              isSelected ? "text-[var(--color-primary)]" : "text-slate-900"
                            }`}
                          >
                            {option.label}
                          </span>
                          <span className="mt-1 text-xs leading-5 text-slate-500">
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {getFieldError("business_mode") ? (
                    <p className="mt-2 text-xs font-semibold text-red-500">
                      {getFieldError("business_mode")}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Password
                    </label>
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                      placeholder="Create password"
                      className={`osdoo-app-input ${
                        getFieldError("password")
                          ? "osdoo-app-input--error"
                          : ""
                      }`}
                    />
                    {getFieldError("password") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("password")}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Confirm password
                    </label>
                    <input
                      type="password"
                      value={form.password_confirmation}
                      onChange={(e) =>
                        updateField("password_confirmation", e.target.value)
                      }
                      placeholder="Repeat password"
                      className={`osdoo-app-input ${
                        getFieldError("password_confirmation")
                          ? "osdoo-app-input--error"
                          : ""
                      }`}
                    />
                    {getFieldError("password_confirmation") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("password_confirmation")}
                      </p>
                    ) : null}
                  </div>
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
                  {loading ? "Creating account…" : "Create account"}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-slate-500">
                Ordering as a customer?{" "}
                <Link
                  to="/register/customer"
                  className="font-semibold text-slate-800 underline decoration-slate-200 underline-offset-2 hover:text-slate-900"
                >
                  Diner sign up
                </Link>
              </p>

              <p className="mt-2 text-center text-xs text-slate-500">
                Already on {platformName}?{" "}
                <Link
                  to="/login"
                  className="font-semibold text-slate-800 underline decoration-slate-200 underline-offset-2 hover:text-slate-900"
                >
                  Log in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


