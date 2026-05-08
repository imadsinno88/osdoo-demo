import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { logoutSession } from "../services/authService";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import CustomerMobileShell from "./CustomerMobileShell";

const nav = [
  { to: "/account/profile", label: "Profile", end: false },
  { to: "/account/orders", label: "Orders", end: false },
  { to: "/account/addresses", label: "Addresses", end: false },
];

function navClass({ isActive }) {
  return [
    "block rounded-xl px-4 py-3 text-sm font-bold transition",
    isActive
      ? "bg-[var(--color-primary)] text-white shadow-sm"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  ].join(" ");
}

function accountPathRoot(pathname) {
  const p = pathname.replace(/\/$/, "") || "/";
  return p === "/account";
}

export default function AccountLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { platformName } = usePlatformBranding();
  const isHub = accountPathRoot(location.pathname);

  if (isHub) {
    return (
      <CustomerMobileShell className="!bg-[#FAFAFA]">
        <Outlet />
      </CustomerMobileShell>
    );
  }

  async function handleLogout() {
    await logoutSession();
    navigate("/discover", { replace: true });
  }

  return (
    <CustomerMobileShell className="!bg-[#FAFAFA]">
      <header className="hidden border-b border-slate-200 bg-white lg:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 transition hover:text-slate-900 lg:hidden"
            >
              <span aria-hidden className="text-lg leading-none text-slate-400">
                ←
              </span>
              Account
            </Link>
            <div className="min-w-0 lg:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                {platformName}
              </p>
              <h1 className="truncate text-base font-black tracking-tight text-slate-900 sm:text-lg">
                My account
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/discover")}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 sm:px-4 sm:text-sm"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 sm:px-4 sm:text-sm"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[220px_1fr] lg:gap-8">
        <nav
          aria-label="Account"
          className="hidden h-fit space-y-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:block"
        >
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="min-h-[280px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:min-h-[320px] lg:p-10">
          <Outlet />
        </main>
      </div>
    </CustomerMobileShell>
  );
}

