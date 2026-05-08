import { useState } from "react";
import { Link } from "react-router-dom";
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
    "Failed to send reset link."
  );
}

export default function ForgotPasswordPage() {
  const { platformName, platformLogo } = usePlatformBranding();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.post("/forgot-password", {
        email: email.trim(),
      });

      setSuccess(
        response?.data?.message ||
          "If an account with that email exists, a password reset link has been sent."
      );
    } catch (err) {
      console.error("Forgot password failed:", err);
      setError(getMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.06)] sm:p-8">
          <div className="mb-6 text-center">
            <div className="flex items-center justify-center gap-3">
              {platformLogo ? (
                <img
                  src={platformLogo}
                  alt={`${platformName} logo`}
                  className="h-8 w-8 rounded-lg object-contain"
                />
              ) : null}
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
                {platformName}
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-black text-slate-900">
              Forgot password
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Enter your email and we’ll send you a password reset link.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                  setSuccess("");
                }}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:color-mix(in_srgb,var(--color-primary)_18%,transparent)]"
                required
              />
            </div>

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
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
              className="w-full rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.22)] transition hover:-translate-y-0.5 hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Back to{" "}
            <Link
              to="/login"
              className="font-extrabold text-[var(--color-primary)] hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

