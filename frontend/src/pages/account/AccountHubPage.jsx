import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ensureRestoredSession,
  logoutSession,
} from "../../services/authService";
import { getAccountProfile } from "../../services/accountService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import MaintenancePage from "../MaintenancePage";

function normalizeRole(role) {
  return String(role || "")
    .toLowerCase()
    .replace(/-/g, "_");
}

function IconChevronRight() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5 shrink-0 text-slate-300"
      aria-hidden
    >
      <path
        d="m9 6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconMapPin() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-6 w-6 text-red-500"
      aria-hidden
    >
      <path
        d="M12 21s7-4.35 7-10a7 7 0 1 0-14 0c0 5.65 7 10 7 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11" r="2.25" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IconHelp() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5 text-slate-500"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M9.5 9.5a2.5 2.5 0 0 1 4.2 1.8c0 1.5-1.2 2-2 2.5-.4.3-.7.6-.7 1.2V15"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 17h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5 text-slate-500"
      aria-hidden
    >
      <path
        d="M10 17H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4M14 21l4-4-4-4M18 13H8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ActionRow({ to, icon, title, subtitle }) {
  return (
    <Link
      to={to}
      className="flex w-full items-center gap-4 rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm transition hover:border-slate-200 hover:shadow-md active:scale-[0.99]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50">
        {icon}
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-sm font-bold text-slate-900">{title}</p>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        ) : null}
      </div>
      <IconChevronRight />
    </Link>
  );
}

function SecondaryRow({ to, icon, label }) {
  return (
    <Link
      to={to}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3.5 text-left text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-200 hover:bg-slate-50"
    >
      {icon}
      <span className="flex-1">{label}</span>
      <IconChevronRight />
    </Link>
  );
}

/**
 * Public account landing: guest CTA or customer hub. Real API data only.
 */
export default function AccountHubPage() {
  const navigate = useNavigate();
  const { platformName } = usePlatformBranding();
  const [phase, setPhase] = useState("loading");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [maintenance, setMaintenance] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const session = await ensureRestoredSession();
        if (session?.maintenance) {
          if (!cancelled) {
            setMaintenance(session.maintenance);
            setPhase("maintenance");
          }
          return;
        }

        const u = session?.user || null;
        if (cancelled) return;
        setUser(u);
        if (!u) {
          setPhase("guest");
          return;
        }
        if (normalizeRole(u.role) !== "customer") {
          setPhase("noncustomer");
          return;
        }
        setPhase("customer");
        try {
          const data = await getAccountProfile();
          if (!cancelled) setProfile(data?.user || null);
        } catch (err) {
          if (!cancelled) {
            setProfileError(
              err?.response?.data?.message ||
                err?.message ||
                "Could not load your profile."
            );
          }
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setPhase("guest");
        }
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    await logoutSession();
    navigate("/discover", { replace: true });
  }

  if (phase === "loading") {
    return (
      <div className="px-4 py-8">
        <div className="mx-auto max-w-lg animate-pulse space-y-4">
          <div className="h-24 rounded-2xl bg-white shadow-sm" />
          <div className="h-16 rounded-xl bg-white shadow-sm" />
          <div className="h-16 rounded-xl bg-white shadow-sm" />
        </div>
      </div>
    );
  }

  if (phase === "maintenance") {
    return <MaintenancePage maintenance={maintenance} context="customer" />;
  }

  if (phase === "guest") {
    return (
      <div className="px-4 py-10">
        <div className="mx-auto max-w-lg">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
            {platformName || "Platform"}
          </p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900">
            Your account
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Sign in to track orders, manage addresses, and check out faster on
            the marketplace.
          </p>

          <div className="mt-8 space-y-3">
            <Link
              to="/login/customer"
              state={{ from: "/account" }}
              className="flex w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)]"
            >
              Sign in
            </Link>
            <Link
              to="/register/customer"
              className="flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-extrabold text-slate-900 shadow-sm transition hover:border-slate-300"
            >
              Create account
            </Link>
          </div>

          <Link
            to="/discover"
            className="mt-8 block text-center text-sm font-bold text-[var(--color-primary)] hover:text-[var(--color-secondary)]"
          >
            Continue browsing Discover
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "noncustomer") {
    const role = normalizeRole(user?.role);
    const primaryHref = role === "owner" ? "/dashboard" : "/admin";
    const primaryLabel = role === "owner" ? "Business dashboard" : "Admin console";

    return (
      <div className="px-4 py-10">
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-black text-slate-900">
            Different account type
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This page is for customer accounts. Open your workspace or browse the
            marketplace.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link
              to={primaryHref}
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white hover:bg-[var(--color-primary-hover)]"
            >
              {primaryLabel}
            </Link>
            <Link
              to="/discover"
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-800"
            >
              Discover
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const name = profile?.name?.trim() || user?.name || "Customer";
  const email = profile?.email?.trim() || user?.email || "";

  return (
    <div className="px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-lg">
        <header className="mb-6">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
            Account
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
            {name}
          </h1>
          {email ? (
            <p className="mt-1 truncate text-sm text-slate-500">{email}</p>
          ) : null}
          <Link
            to="/account/profile"
            className="mt-3 inline-flex text-sm font-bold text-[var(--color-primary)] hover:text-[var(--color-secondary)]"
          >
            View profile
          </Link>
        </header>

        {profileError ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {profileError}
          </div>
        ) : null}

        <section aria-label="Account actions" className="space-y-3">
          <h2 className="sr-only">Main actions</h2>
          <ActionRow
            to="/account/addresses"
            icon={<IconMapPin />}
            title="Addresses"
            subtitle="Delivery and saved locations"
          />
        </section>

        <section
          aria-label="More"
          className="mt-8 space-y-2 border-t border-slate-200/80 pt-6"
        >
          <h2 className="mb-3 text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
            Support
          </h2>
          <SecondaryRow
            to="/contact"
            icon={<IconHelp />}
            label="Help"
          />
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3.5 text-left text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-200 hover:bg-slate-50"
          >
            <IconLogout />
            <span className="flex-1">Log out</span>
          </button>
        </section>
      </div>
    </div>
  );
}

