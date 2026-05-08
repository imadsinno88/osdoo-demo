import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { logoutSession } from "../services/authService";
import { getStoredRestaurant, getStoredUser } from "../utils/authStorage";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import {
  BUSINESS_MODES,
  isModeAllowed,
  resolveBusinessMode,
} from "../utils/businessMode";

/**
 * Dashboard Layout — grouped sidebar navigation (SaaS-grade).
 *
 * The owner sidebar is organised into logical sections the way
 * Stripe / Shopify / Toast POS group their navigation: each section
 * carries a small uppercase title with items grouped underneath.
 *
 * Design goals:
 *   - Routes are unchanged. Only the visual grouping is new.
 *   - Active states (NavLink) keep their original logic. Nested
 *     routes like /dashboard/settings/currency automatically keep
 *     Settings highlighted because NavLink treats `to` as a prefix
 *     match by default, and we only set `end` on the "home" links.
 *   - Structure is future-ready for business-mode gating:
 *     every group carries optional `businessModes` + `hidden` hints.
 *     When we later want to hide MENU on pure grocery shops, or
 *     swap POS for a "Grocery" section, we filter the groups —
 *     the render stays identical.
 *
 * Out of scope of this pass:
 *   - Icon system. Left alone on purpose.
 *   - Actual business-mode filtering (structure is ready, logic
 *     will be wired in a follow-up so we don't change behavior
 *     silently).
 *   - Admin sidebar grouping (admin side is small and flat — kept
 *     as the existing flat list so this change is surgical).
 */

/**
 * Owner sidebar, grouped.
 *
 * Each group shape:
 *   {
 *     id:             stable string id (used for React key + future
 *                     conditional gating, never for routing).
 *     title:          UPPERCASE section label.
 *     items:          [{ to, label, end? }]
 *     businessModes?: future gate hint, e.g. ['food','hybrid'].
 *                     `undefined` means "always visible".
 *     hidden?:        boolean — future override flag. Defaults false.
 *   }
 *
 * Items in every group follow the same schema the old flat array
 * used — `to`, `label`, optional `end` — so future changes remain
 * localised to this constant.
 */
/**
 * Business Mode quick reference for sidebar gating
 * ------------------------------------------------
 *   restaurant → menu + QR + shared modules
 *   grocery    → storefront-focused
 *   store      → retail catalog + checkout
 *   hybrid     → restaurant + grocery/retail
 *
 * Per the spec, hybrid always sees the full restaurant-side set, so
 * every "restaurant-only" entry includes both restaurant and hybrid.
 */
const RESTAURANT_AND_HYBRID = [
  BUSINESS_MODES.RESTAURANT,
  BUSINESS_MODES.HYBRID,
];

/** POS + catalog: restaurant, hybrid, grocery, and retail store. */
const CATALOG_AND_POS_MODES = [
  BUSINESS_MODES.RESTAURANT,
  BUSINESS_MODES.HYBRID,
  BUSINESS_MODES.GROCERY,
  BUSINESS_MODES.STORE,
];

const RETAIL_AND_HYBRID_MODES = [
  BUSINESS_MODES.GROCERY,
  BUSINESS_MODES.STORE,
  BUSINESS_MODES.HYBRID,
];

const OWNER_NAV_GROUPS = [
  {
    id: "operations",
    title: "Operations",
    items: [
      { to: "/dashboard", label: "Dashboard", end: true },
      { to: "/dashboard/orders", label: "Orders" },
      { to: "/dashboard/drivers", label: "Drivers" },
      { to: "/pos", label: "POS", businessModes: CATALOG_AND_POS_MODES },
      { to: "/dashboard/customers", label: "Customers" },
    ],
  },
  {
    id: "menu",
    title: "Menu",
    // Categories / Items / Modifiers back the same `items` API used by
    // POS for both food and grocery storefronts.
    businessModes: CATALOG_AND_POS_MODES,
    items: [
      { to: "/dashboard/categories", label: "Categories" },
      {
        to: "/dashboard/marketplace-categories",
        label: "Marketplace Categories",
        businessModes: RETAIL_AND_HYBRID_MODES,
      },
      { to: "/dashboard/brands", label: "Brands", businessModes: RETAIL_AND_HYBRID_MODES },
      { to: "/dashboard/items", label: "Items" },
      { to: "/dashboard/modifiers", label: "Modifiers" },
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    items: [
      { to: "/dashboard/customer-campaigns", label: "Campaigns" },
      {
        to: "/dashboard/store-banners",
        label: "Store Banners",
        businessModes: RETAIL_AND_HYBRID_MODES,
      },
      {
        to: "/dashboard/store-sections",
        label: "Sections",
        businessModes: RETAIL_AND_HYBRID_MODES,
      },
      {
        to: "/dashboard/marketplace-promotions",
        label: "Promotions",
        businessModes: RETAIL_AND_HYBRID_MODES,
      },
      { to: "/dashboard/stories", label: "Stories" },
    ],
  },
  {
    id: "finance",
    title: "Finance",
    items: [
      { to: "/dashboard/payments", label: "Payments" },
      { to: "/dashboard/subscription", label: "Subscription" },
    ],
  },
  {
    id: "insights",
    title: "Insights",
    items: [{ to: "/dashboard/analytics", label: "Analytics" }],
  },
  {
    id: "system",
    title: "System",
    items: [
      // Settings intentionally has NO `end` flag: NavLink treats
      // `/dashboard/settings` as a prefix match, so
      // /dashboard/settings/currency, /pos, /payments, /promotions
      // all keep Settings highlighted automatically.
      { to: "/dashboard/settings", label: "Settings" },
      // QR menus are a restaurant concept — grocery shops use the
      // /shop/:slug storefront instead.
      { to: "/dashboard/qr", label: "QR", businessModes: RESTAURANT_AND_HYBRID },
    ],
  },
];

/**
 * Runtime group filter.
 *
 * Reads the current `businessMode` out of `context` and applies the
 * declarative `businessModes` gate on both groups and items. Keeps
 * two existing safety nets: explicit `hidden` flags, and groups that
 * end up empty after filtering are dropped so the UI never shows a
 * title with no links beneath it.
 *
 * Callers that don't pass a mode (or pass an unknown mode) get the
 * full legacy sidebar — matches the spec's backward-compatibility
 * requirement that legacy restaurants behave exactly as 'food'.
 */
function resolveVisibleGroups(groups, context = {}) {
  const currentMode = resolveBusinessMode(context.businessMode);

  return groups
    .filter((group) => !group.hidden)
    .filter((group) => isModeAllowed(currentMode, group.businessModes))
    .map((group) => ({
      ...group,
      items: (group.items || [])
        .filter((item) => !item.hidden)
        .filter((item) => isModeAllowed(currentMode, item.businessModes)),
    }))
    .filter((group) => group.items.length > 0);
}

const ADMIN_LINKS = [
  { to: "/admin", label: "Admin Home", end: true },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/stores", label: "Stores" },
  { to: "/admin/marketplace-categories", label: "Marketplace Categories" },
  { to: "/admin/plans", label: "Plans" },
  { to: "/admin/public-marketplace", label: "Public Marketplace" },
  { to: "/admin/platform-settings", label: "Platform Branding" },
];

function normalizeRole(role) {
  return String(role || "").toLowerCase().replace(/-/g, "_");
}

function SidebarItem({ item, onNavigate }) {
  return (
    <NavLink
      to={item.to}
      end={Boolean(item.end)}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
          isActive
            ? "bg-red-50 text-[var(--color-primary)]"
            : "text-slate-700 hover:bg-slate-50"
        }`
      }
    >
      {item.label}
    </NavLink>
  );
}

function SidebarSectionTitle({ children }) {
  return (
    <p className="mb-2 px-4 pt-1 text-xs font-black uppercase tracking-wider text-slate-400">
      {children}
    </p>
  );
}

function OwnerNav({ groups, onNavigate }) {
  return (
    <nav aria-label="Primary" className="space-y-5">
      {groups.map((group) => (
        <div key={group.id} data-nav-group={group.id}>
          <SidebarSectionTitle>{group.title}</SidebarSectionTitle>
          <div className="space-y-1">
            {group.items.map((item) => (
              <SidebarItem key={item.to} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function AdminNav({ links, onNavigate }) {
  return (
    <nav aria-label="Primary" className="space-y-1">
      {links.map((link) => (
        <SidebarItem key={link.to} item={link} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}

export default function DashboardLayout() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  // Owner-side groups are filtered through `resolveVisibleGroups`
  // so future `business_mode` gating slots in here (e.g. pass
  // `{ businessMode: restaurant?.business_mode }`).
  const ownerGroups = resolveVisibleGroups(OWNER_NAV_GROUPS, {
    businessMode: restaurant?.business_mode,
  });

  const sidebarTitle = isAdmin
    ? `${platformName} Admin`
    : restaurant?.name || "Business Dashboard";

  const sidebarSubtitle = isAdmin
    ? `${user?.name || "Administrator"} · All ${platformName} businesses`
    : user?.name || "Owner";

  const mobileContextLine = isAdmin
    ? `${platformName} Admin`
    : restaurant?.name || "Dashboard";

  async function handleLogout() {
    setMobileMenuOpen(false);
    await logoutSession();
    navigate("/login");
  }

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    if (mobileMenuOpen) {
      window.addEventListener("keydown", handleEscape);
    }

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <div className="mx-auto flex max-w-[1600px] gap-4 px-4 py-4 lg:gap-5 lg:px-6">
        <aside className="hidden w-[260px] shrink-0 lg:block">
          <div className="sticky top-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-6 text-white">
              <div className="flex items-center gap-3">
                {showBrandLogo ? (
                  <img
                    src={platformLogo}
                    alt={`${platformName} logo`}
                    className="h-9 w-9 rounded-xl bg-white/10 object-contain p-1"
                  />
                ) : null}
                {showBrandText ? (
                  <p className="text-xs font-black uppercase tracking-[0.28em] text-[color:var(--color-primary)]/80">
                    {isAdmin ? `${platformName} · Platform` : platformName}
                  </p>
                ) : null}
              </div>
              <h1 className="mt-2 text-xl font-black leading-snug">
                {sidebarTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {sidebarSubtitle}
              </p>
              {isAdmin ? (
                <p className="mt-3 text-xs font-medium leading-relaxed text-slate-300/95">
                  Monitor {platformName} tenants, analytics, and business
                  records from one place.
                </p>
              ) : null}
            </div>

            <div className="p-4">
              {isAdmin ? (
                <AdminNav links={ADMIN_LINKS} />
              ) : (
                <OwnerNav groups={ownerGroups} />
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-5 inline-flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                Logout
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm lg:hidden">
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
                  <p className="truncate text-xs font-black uppercase tracking-[0.2em] text-[var(--color-primary)]">
                    {isAdmin ? `${platformName} · Platform` : platformName}
                  </p>
                ) : null}
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {mobileContextLine}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
              >
                <span className="text-lg leading-none">☰</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white"
              >
                Logout
              </button>
            </div>
          </div>

          <div
            className={`fixed inset-0 z-40 bg-slate-900/50 transition-opacity duration-200 lg:hidden ${
              mobileMenuOpen
                ? "pointer-events-auto opacity-100"
                : "pointer-events-none opacity-0"
            }`}
            onClick={closeMobileMenu}
            aria-hidden={!mobileMenuOpen}
          />
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-[86%] max-w-[340px] transform border-r border-slate-200 bg-white shadow-2xl transition-transform duration-200 lg:hidden ${
              mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            }`}
            aria-hidden={!mobileMenuOpen}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
              <div className="min-w-0">
                <p className="truncate text-xs font-black uppercase tracking-[0.18em] text-[var(--color-primary)]">
                  {isAdmin ? `${platformName} · Platform` : platformName}
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {mobileContextLine}
                </p>
              </div>
              <button
                type="button"
                onClick={closeMobileMenu}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
                aria-label="Close navigation menu"
              >
                ✕
              </button>
            </div>

            <div className="h-[calc(100%-73px)] overflow-y-auto p-4">
              {isAdmin ? (
                <AdminNav links={ADMIN_LINKS} onNavigate={closeMobileMenu} />
              ) : (
                <OwnerNav groups={ownerGroups} onNavigate={closeMobileMenu} />
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-5 inline-flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                Logout
              </button>
            </div>
          </aside>

          <Outlet />
        </main>
      </div>
    </div>
  );
}
