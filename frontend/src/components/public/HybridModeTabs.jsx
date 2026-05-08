import { Link } from "react-router-dom";

/**
 * HybridModeTabs — shown ONLY on hybrid restaurant storefronts.
 *
 * Renders a compact pill-style switcher between:
 *   /menu/:slug  — restaurant food menu
 *   /shop/:slug  — grocery / store marketplace
 *
 * Pure presentational: receives the slug and which tab is currently
 * active. Renders nothing when slug is absent (safe to mount early).
 * Never rendered for single-mode (restaurant / grocery / store) accounts.
 *
 * Props
 *   slug      {string}        restaurant slug (used to build hrefs)
 *   activeTab {"menu"|"shop"} which tab to highlight as current
 */
export default function HybridModeTabs({ slug, activeTab }) {
  if (!slug) return null;

  return (
    <nav
      aria-label="Switch storefront"
      className="flex justify-center border-b border-slate-100 bg-white px-4 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
    >
      <div className="flex gap-1 rounded-full border border-slate-200 bg-slate-100/80 p-1">
        <Link
          to={`/menu/${slug}`}
          replace
          aria-current={activeTab === "menu" ? "page" : undefined}
          className={`min-w-[4.5rem] rounded-full px-5 py-1.5 text-center text-sm font-bold leading-none transition-all duration-150 ${
            activeTab === "menu"
              ? "bg-teal-500 text-white shadow-sm"
              : "text-slate-500 hover:bg-white hover:text-slate-800"
          }`}
        >
          Menu
        </Link>
        <Link
          to={`/shop/${slug}`}
          replace
          aria-current={activeTab === "shop" ? "page" : undefined}
          className={`min-w-[4.5rem] rounded-full px-5 py-1.5 text-center text-sm font-bold leading-none transition-all duration-150 ${
            activeTab === "shop"
              ? "bg-teal-500 text-white shadow-sm"
              : "text-slate-500 hover:bg-white hover:text-slate-800"
          }`}
        >
          Shop
        </Link>
      </div>
    </nav>
  );
}
