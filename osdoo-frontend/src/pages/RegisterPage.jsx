import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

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
      });

      const token = response?.data?.token || "";
      const user = response?.data?.user || null;
      const restaurant = response?.data?.restaurant || null;

      if (token) {
        localStorage.setItem("token", token);
        localStorage.setItem("osdoo_token", token);
      }

      if (user) {
        localStorage.setItem("user", JSON.stringify(user));
        localStorage.setItem("osdoo_user", JSON.stringify(user));

        if (user?.restaurant_id) {
          localStorage.setItem("restaurant_id", String(user.restaurant_id));
        }
      }

      if (restaurant) {
        localStorage.setItem("restaurant", JSON.stringify(restaurant));
      }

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
              Create your restaurant account
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-200 sm:text-base">
              Launch your restaurant dashboard, manage your menu, receive
              orders, track customers, and prepare your business for full SaaS
              growth inside {platformName}.
            </p>

            <div className="mt-8 space-y-4">
              <div className="rounded-[24px] border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-sm font-black">Your account creates:</p>
                <p className="mt-1 text-sm text-slate-200">
                  Owner user + restaurant + default settings automatically.
                </p>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-sm font-black">Ready for growth:</p>
                <p className="mt-1 text-sm text-slate-200">
                  Orders, customers, QR menu, payments, and dashboard flows all
                  start from this account.
                </p>
              </div>
            </div>

            <div className="mt-10 text-sm text-slate-300">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-extrabold text-white underline underline-offset-4"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-xl">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                  Register
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Fill in the details below to create your owner account and
                  restaurant workspace.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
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
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        getFieldError("name")
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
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
                      Restaurant name
                    </label>
                    <input
                      type="text"
                      value={form.restaurant_name}
                      onChange={(e) =>
                        updateField("restaurant_name", e.target.value)
                      }
                      placeholder="Enter restaurant name"
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        getFieldError("restaurant_name")
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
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
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="03 123 456"
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        getFieldError("phone")
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
                      }`}
                    />
                    {getFieldError("phone") ? (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {getFieldError("phone")}
                      </p>
                    ) : null}
                  </div>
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
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        getFieldError("password_confirmation")
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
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
                  {loading ? "Creating account..." : "Create account"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-500">
                Already registered?{" "}
                <Link
                  to="/login"
                  className="font-extrabold text-slate-900 underline underline-offset-4"
                >
                  Login here
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
