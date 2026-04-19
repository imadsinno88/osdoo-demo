import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { logoutSession } from "../services/authService";
import { getStoredRestaurant, getStoredUser } from "../utils/authStorage";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

const ownerLinks = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/dashboard/orders", label: "Orders" },
  { to: "/dashboard/customers", label: "Customers" },
  { to: "/dashboard/customer-campaigns", label: "Campaigns" },
  { to: "/dashboard/categories", label: "Categories" },
  { to: "/dashboard/items", label: "Items" },
  { to: "/dashboard/modifiers", label: "Modifiers" },
  { to: "/dashboard/payments", label: "Payments" },
  { to: "/dashboard/analytics", label: "Analytics" },
  { to: "/dashboard/settings", label: "Settings" },
  { to: "/dashboard/qr", label: "QR" },
];

const adminLinks = [
  { to: "/admin", label: "Admin Home" },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/restaurants", label: "Restaurants" },
  { to: "/admin/platform-settings", label: "Platform Branding" },
];

function normalizeRole(role) {
  return String(role || "").toLowerCase().replace(/-/g, "_");
}

export default function DashboardLayout() {
  const navigate = useNavigate();
  const {
    platformName,
    platformLogo,
    showBrandLogo,
    showBrandText,
  } = usePlatformBranding();

  const user = getStoredUser();
  const restaurant = getStoredRestaurant();

  const role = normalizeRole(user?.role);
  const isAdmin = role === "admin" || role === "super_admin";

  const links = isAdmin ? adminLinks : ownerLinks;

  const sidebarTitle = isAdmin
    ? `${platformName} Admin`
    : restaurant?.name || "Restaurant Dashboard";

  const sidebarSubtitle = isAdmin
    ? `${user?.name || "Administrator"} · All ${platformName} restaurants`
    : user?.name || "Owner";

  const mobileContextLine = isAdmin
    ? `${platformName} Admin`
    : restaurant?.name || "Dashboard";

  async function handleLogout() {
    await logoutSession();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <div className="mx-auto flex max-w-[1600px] gap-6 px-4 py-4 lg:px-6">
        <aside className="hidden w-[260px] shrink-0 lg:block">
          <div className="sticky top-4 overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_45%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-6 text-white">
              <div className="flex items-center gap-3">
                {showBrandLogo ? (
                  <img
                    src={platformLogo}
                    alt={`${platformName} logo`}
                    className="h-9 w-9 rounded-xl bg-white/10 object-contain p-1"
                  />
                ) : null}
                {showBrandText ? (
                  <p className="text-xs font-black uppercase tracking-[0.28em] text-teal-200/90">
                    {isAdmin ? `${platformName} · Platform` : platformName}
                  </p>
                ) : null}
              </div>
              <h1 className="mt-2 text-xl font-black leading-snug">{sidebarTitle}</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{sidebarSubtitle}</p>
              {isAdmin ? (
                <p className="mt-3 text-xs font-medium leading-relaxed text-slate-300/95">
                  Monitor {platformName} tenants, analytics, and restaurant records from one place.
                </p>
              ) : null}
            </div>

            <div className="p-4">
              <nav className="space-y-2">
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === "/dashboard" || link.to === "/admin"}
                    className={({ isActive }) =>
                      `flex items-center rounded-2xl px-4 py-3 text-sm font-bold transition ${
                        isActive
                          ? "bg-teal-50 text-teal-700"
                          : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>

              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 inline-flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                Logout
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between rounded-[28px] border border-slate-200 bg-white px-5 py-4 shadow-sm lg:hidden">
            <div className="flex min-w-0 items-center gap-3">
              {showBrandLogo ? (
                <img
                  src={platformLogo}
                  alt={`${platformName} logo`}
                  className="h-9 w-9 shrink-0 rounded-xl object-contain"
                />
              ) : null}
              <div className="min-w-0">
                {showBrandText ? (
                  <p className="truncate text-xs font-black uppercase tracking-[0.2em] text-teal-600">
                    {isAdmin ? `${platformName} · Platform` : platformName}
                  </p>
                ) : null}
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {mobileContextLine}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to={isAdmin ? "/admin" : "/dashboard"}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700"
              >
                Home
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white"
              >
                Logout
              </button>
            </div>
          </div>

          <Outlet />
        </main>
      </div>
    </div>
  );
}
