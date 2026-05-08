import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { setAuthSession } from "../utils/authStorage";
import { syncMe } from "../services/authService";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

export default function CustomerRegisterPage() {
  const navigate = useNavigate();
  const { platformName, platformLogo } = usePlatformBranding();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await api.post("/register/customer", {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
      });

      const user = response?.data?.user || null;
      const token = response?.data?.token || null;
      setAuthSession({ user, restaurant: null, token });

      try {
        await syncMe();
      } catch (syncError) {
        console.warn("Post-register me sync failed.", syncError);
      }

      navigate("/discover", { replace: true });
    } catch (err) {
      const validationErrors = err?.response?.data?.errors || {};
      const firstMessage =
        typeof err?.response?.data?.message === "string"
          ? err.response.data.message
          : Object.values(validationErrors).flat()?.[0] ||
            "Could not create account.";
      setError(firstMessage);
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
                alt=""
                className="h-9 w-9 rounded-xl border border-slate-100 bg-white object-contain p-1"
              />
            ) : null}
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              {platformName}
            </p>
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Create your account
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
              {error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Name
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  className="osdoo-app-input"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className="osdoo-app-input"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  className="osdoo-app-input"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Confirm password
                </label>
                <input
                  type="password"
                  required
                  value={form.password_confirmation}
                  onChange={(e) =>
                    updateField("password_confirmation", e.target.value)
                  }
                  className="osdoo-app-input"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="osdoo-app-cta"
              >
                {loading ? "Creating…" : "Create account"}
              </button>
            </form>

            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
              <p>
                <span className="text-slate-500">Have an account?</span>{" "}
                <Link
                  to="/login/customer"
                  className="font-bold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                >
                  Sign in
                </Link>
              </p>
              <p className="text-xs text-slate-500">
                Business owner?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-slate-600 underline decoration-slate-200 underline-offset-2 hover:text-slate-900"
                >
                  Register your business
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
