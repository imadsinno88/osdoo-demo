import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAccountProfile } from "../../services/accountService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";

function formatJoinedDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export default function AccountProfilePage() {
  const { platformName, branding } = usePlatformBranding();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");
        const data = await getAccountProfile();
        if (!cancelled) {
          setProfile(data?.user || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message ||
              err?.message ||
              "Could not load profile."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-7 w-40 rounded-lg bg-slate-100" />
        <div className="h-40 max-w-lg rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const initial = String(profile?.name || profile?.email || "?")
    .trim()
    .charAt(0)
    .toUpperCase();

  const supportEmail = String(branding?.support_email || "").trim();
  const editProfileMailto = supportEmail
    ? `mailto:${supportEmail}?subject=${encodeURIComponent(
        `${platformName} — profile update`
      )}`
    : null;

  return (
    <div className="space-y-5">
      <header className="border-b border-slate-100 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Account
        </p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
          Profile
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Your details on {platformName}.
        </p>
      </header>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
        {editProfileMailto ? (
          <a
            href={editProfileMailto}
            className="osdoo-app-cta sm:w-auto sm:min-w-[11rem] sm:px-6"
          >
            Edit profile
          </a>
        ) : (
          <Link
            to="/contact"
            className="osdoo-app-cta sm:w-auto sm:min-w-[11rem] sm:px-6"
          >
            Edit profile
          </Link>
        )}
        <Link
          to="/forgot-password"
          className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-white sm:w-auto"
        >
          Change password
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-gradient-to-br from-slate-50 to-white text-xl font-black text-[var(--color-primary)] shadow-sm ring-2 ring-white"
            aria-hidden
          >
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-slate-900">
              {profile?.name || "—"}
            </p>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {profile?.email || "—"}
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-6 border-t border-slate-100 pt-6">
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Personal
            </h3>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-slate-500">Full name</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {profile?.name || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500">Member since</dt>
                <dd className="mt-1 text-sm text-slate-700">
                  {formatJoinedDate(profile?.created_at)}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Contact
            </h3>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-slate-500">Email</dt>
                <dd className="mt-1 break-words text-sm font-semibold text-slate-900">
                  {profile?.email || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500">Mobile</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {profile?.phone?.trim() ? profile.phone : "—"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

