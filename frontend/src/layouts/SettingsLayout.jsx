import { NavLink, Outlet } from "react-router-dom";

/**
 * Settings — shared layout (owner dashboard).
 *
 * Presentation-only wrapper that organizes every settings sub-page
 * (General / POS / Currency / Payments) into a single 2-column
 * layout with a persistent left section nav.
 *
 * This layout does NOT:
 *   - rewrite, refactor, or replace any sub-page
 *   - touch the settings form logic, save logic, or API calls
 *   - change request/response formats or endpoints
 *
 * Sub-pages keep their own headers, forms, and save buttons exactly as
 * they are today. The layout only provides structural navigation.
 */

const SETTINGS_SECTIONS = [
  {
    to: "/dashboard/settings/restaurant",
    label: "General",
    description: "Profile, type, branding, and hours",
  },
  {
    to: "/dashboard/settings/pos",
    label: "POS",
    description: "Point of sale preferences",
  },
  {
    to: "/dashboard/settings/currency",
    label: "Currency",
    description: "Base and secondary display",
  },
  {
    to: "/dashboard/settings/payments",
    label: "Payments",
    description: "MontyPay & gateway (full page)",
  },
  {
    to: "/dashboard/settings/promotions",
    label: "Promotions",
    description: "Promo codes & discounts",
  },
];

function SectionNavItem({ section }) {
  return (
    <NavLink
      to={section.to}
      end
      className={({ isActive }) =>
        [
          "group block shrink-0 rounded-xl border px-3 py-2 text-left transition",
          isActive
            ? "border-red-200 bg-red-50 text-[var(--color-primary)] shadow-[0_6px_20px_rgba(220,38,38,0.12)]"
            : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50",
        ].join(" ")
      }
    >
      <span className="block text-sm font-extrabold">{section.label}</span>
      <span className="mt-0.5 block truncate text-[11px] font-semibold leading-snug text-slate-500 group-hover:text-slate-500">
        {section.description}
      </span>
    </NavLink>
  );
}

export default function SettingsLayout() {
  return (
    <div className="osdoo-settings-container w-full">
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,200px)_minmax(0,1fr)] lg:gap-5">
      <aside className="min-w-0">
        <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm lg:sticky lg:top-4">
          <div className="px-2.5 pb-1.5 pt-1.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
              Workspace
            </p>
            <h2 className="mt-0.5 text-base font-black text-slate-900">Settings</h2>
          </div>

          <nav
            aria-label="Settings sections"
            className="flex gap-1.5 overflow-x-auto p-0.5 lg:flex-col lg:gap-1 lg:overflow-visible"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {SETTINGS_SECTIONS.map((section) => (
              <SectionNavItem key={section.to} section={section} />
            ))}
          </nav>
        </div>
      </aside>

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
    </div>
  );
}


