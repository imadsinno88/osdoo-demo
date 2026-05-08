import { useState } from "react";
import { Link } from "react-router-dom";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import { logoutSession } from "../services/authService";

/**
 * Shown when an owner’s business is pending or rejected by platform admins.
 * Session may still hold a valid token; the dashboard is blocked until approved.
 */
function ContactRow({ label, value, href }) {
  const v = String(value || "").trim();
  if (!v) {
    return null;
  }
  const content = href ? (
    <a
      className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900"
      href={href}
    >
      {v}
    </a>
  ) : (
    <span className="font-semibold text-slate-900">{v}</span>
  );
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
      <span className="text-xs font-bold uppercase tracking-wide text-slate-500 sm:min-w-[5.5rem]">
        {label}
      </span>
      {content}
    </div>
  );
}

export default function AccountUnderReviewPage() {
  const { platformName, branding } = usePlatformBranding();
  const [leaving, setLeaving] = useState(false);
  const supportEmail = String(branding?.support_email || "").trim();
  const supportPhone = String(branding?.support_phone || "").trim();
  const websiteUrl = String(branding?.website_url || "").trim();

  async function handleLogout() {
    setLeaving(true);
    try {
      await logoutSession();
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
            {platformName}
          </p>
          <h1 className="mt-3 text-2xl font-black text-slate-900">
            Account under review
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            A platform administrator is reviewing your business registration. Your
            owner dashboard stays unavailable until the account is approved. If
            you need to reach the team, use the contact details below.
          </p>
          {supportEmail || supportPhone || websiteUrl ? (
            <div className="mt-6 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                Platform contact
              </p>
              <div className="mt-2 space-y-2 text-sm text-slate-700">
                <ContactRow
                  label="Email"
                  value={supportEmail}
                  href={supportEmail ? `mailto:${supportEmail}` : ""}
                />
                <ContactRow
                  label="Phone"
                  value={supportPhone}
                  href={supportPhone ? `tel:${supportPhone.replace(/\s+/g, "")}` : ""}
                />
                <ContactRow
                  label="Website"
                  value={
                    websiteUrl
                      ? websiteUrl.replace(/^https?:\/\//i, "")
                      : ""
                  }
                  href={
                    websiteUrl
                      ? /^https?:\/\//i.test(websiteUrl)
                        ? websiteUrl
                        : `https://${websiteUrl.replace(/^\/+/, "")}`
                      : ""
                  }
                />
              </div>
            </div>
          ) : (
            <p className="mt-5 text-sm text-slate-500">
              When the platform team adds public support details in platform
              settings, they will appear here.
            </p>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleLogout}
              disabled={leaving}
              className="inline-flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {leaving ? "Signing out…" : "Sign out"}
            </button>
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 sm:w-auto"
            >
              Back to home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
