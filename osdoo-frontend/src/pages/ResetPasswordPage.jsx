import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

function getMessage(err) {
  const validationErrors = err?.response?.data?.errors;
  const firstValidationMessage =
    validationErrors && typeof validationErrors === "object"
      ? Object.values(validationErrors)?.flat?.()?.[0]
      : null;

  return (
    firstValidationMessage ||
    err?.response?.data?.message ||
    err?.message ||
    "Failed to reset password."
  );
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { platformName, platformLogo } = usePlatformBranding();

  const token = searchParams.get("token") || "";
  const emailFromUrl = searchParams.get("email") || "";

  const [form, setForm] = useState({
    email: emailFromUrl,
    token,
    password: "",
    password_confirmation: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setError("");
    setSuccess("");
  }

  const passwordChecks = useMemo(() => {
    const password = form.password || "";

    return {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /\d/.test(password),
      matches:
        password.length > 0 &&
        form.password_confirmation.length > 0 &&
        password === form.password_confirmation,
    };
  }, [form.password, form.password_confirmation]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.post("/reset-password", {
        token: form.token,
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
      });

      setSuccess(
        response?.data?.message || "Password reset successfully."
      );

      setTimeout(() => {
        navigate("/login");
      }, 1200);
    } catch (err) {
      console.error("Reset password failed:", err);
      setError(getMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const missingRequiredLinkData = !form.token || !form.email;

  return (
    <div className="min-h-screen bg-[#f5f7fb] px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.06)] sm:p-8">
          <div className="mb-6 text-center">
            <div className="flex items-center justify-center gap-3">
              {platformLogo ? (
                <img
                  src={platformLogo}
                  alt={`${platformName} logo`}
                  className="h-8 w-8 rounded-lg object-contain"
                />
              ) : null}
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F06543]">
                {platformName}
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-black text-slate-900">
              Reset password
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Create a new password for your account.
            </p>
          </div>

          {missingRequiredLinkData ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
                Invalid or incomplete reset link.
              </div>

              <Link
                to="/forgot-password"
                className="inline-flex w-full items-center justify-center rounded-2xl bg-slate-950 px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(15,23,42,0.15)] transition hover:-translate-y-0.5 hover:bg-[#F06543]"
              >
                Request a new link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:border-[#1DA1F2] focus:ring-4 focus:ring-sky-100"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  New password
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  placeholder="Enter a new password"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:border-[#1DA1F2] focus:ring-4 focus:ring-sky-100"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Confirm new password
                </label>
                <input
                  type="password"
                  value={form.password_confirmation}
                  onChange={(e) =>
                    updateField("password_confirmation", e.target.value)
                  }
                  placeholder="Confirm your new password"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:border-[#F06543] focus:ring-4 focus:ring-orange-100"
                  required
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-sm font-bold text-slate-800">
                  Password requirements
                </p>

                <div className="mt-3 space-y-2 text-xs font-semibold">
                  <div
                    className={
                      passwordChecks.minLength
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }
                  >
                    • At least 8 characters
                  </div>
                  <div
                    className={
                      passwordChecks.hasUpper
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }
                  >
                    • At least 1 uppercase letter
                  </div>
                  <div
                    className={
                      passwordChecks.hasLower
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }
                  >
                    • At least 1 lowercase letter
                  </div>
                  <div
                    className={
                      passwordChecks.hasNumber
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }
                  >
                    • At least 1 number
                  </div>
                  <div
                    className={
                      passwordChecks.matches
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }
                  >
                    • Passwords match
                  </div>
                </div>
              </div>

              {error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
                  {error}
                </div>
              ) : null}

              {success ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                  {success}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-slate-950 px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(15,23,42,0.15)] transition hover:-translate-y-0.5 hover:bg-[#F06543] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            Back to{" "}
            <Link
              to="/login"
              className="font-extrabold text-[#1DA1F2] hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
