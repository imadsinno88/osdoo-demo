import { Link } from "react-router-dom";

/**
 * Shared public storefront TOP BAR only (not the hero/brand block):
 * [ optional back ] | search (center, flex) | cart.
 * Use `embedded` when composing inside a parent sticky &lt;header&gt; (e.g. GroceryHeader).
 */
function SearchField({ value, onChange, placeholder = "Search groceries" }) {
  return (
    <label className="group relative flex min-w-0 flex-1 items-center">
      <span className="pointer-events-none absolute left-3 text-slate-400 transition group-focus-within:text-[var(--color-primary)] sm:left-4">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px] sm:h-5 sm:w-5">
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 rounded-xl border border-slate-200/90 bg-slate-50 py-1.5 pl-8 pr-8 text-sm font-semibold text-slate-800 placeholder:text-slate-400 shadow-sm transition focus:border-[var(--color-primary)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[color:var(--color-primary)]/15 sm:py-2 sm:pl-10 sm:pr-9"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange?.("")}
          aria-label="Clear search"
          className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:right-2 sm:h-8 sm:w-8"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-3.5 w-3.5 sm:h-4 sm:w-4">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      ) : null}
    </label>
  );
}

function CartButton({ count, onClick, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open cart"
      className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-[color:var(--color-primary)]/35 hover:text-[var(--color-secondary)] active:scale-95 sm:h-11 sm:w-11 ${className}`.trim()}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px] sm:h-5 sm:w-5">
        <path
          d="M4 6h2l1.5 10a2 2 0 0 0 2 1.8h7.1a2 2 0 0 0 2-1.6L20 8H7"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="10" cy="21" r="1.2" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="17" cy="21" r="1.2" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      {count > 0 ? (
        <span
          aria-label={`${count} items in cart`}
          className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[1.1rem] items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[9px] font-black text-white shadow-[0_4px_10px_rgba(14,165,233,0.35)] sm:-right-1 sm:-top-1 sm:min-w-[1.25rem] sm:text-[10px]"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </button>
  );
}

export default function PublicTopBar({
  backTo = null,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Search groceries",
  cartItemCount = 0,
  onOpenCart,
  hideCartOnMobile = false,
  /**
   * When true, only render the inner row (parent supplies sticky + border).
   * Used by GroceryHeader so one sticky block wraps top bar + brand.
   */
  embedded = false,
  /** Renders after the cart (e.g. public menu share). Order: back | search | cart | share. */
  shareButton = null,
  /** Optional extra action rendered after the cart and before share, used by grocery/shop only. */
  extraAction = null,
}) {
  const bar = (
    <div
      className={`mx-auto max-w-6xl px-3 sm:px-4 ${embedded ? "py-1.5" : "py-1.5"}`}
    >
      <div className="flex min-h-[2.25rem] items-center gap-1.5 sm:min-h-10 sm:gap-2.5">
        <div className="shrink-0">
          {backTo ? (
            <Link
              to={backTo}
              aria-label="Back"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-black leading-none text-slate-800 shadow-sm transition hover:border-slate-300 active:scale-95 sm:h-10 sm:w-10"
            >
              <span aria-hidden="true">‹</span>
            </Link>
          ) : null}
        </div>
        <SearchField
          value={searchValue}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
        />
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <CartButton
            count={cartItemCount}
            onClick={onOpenCart}
            className={hideCartOnMobile ? "hidden md:inline-flex" : ""}
          />
          {extraAction}
          {shareButton}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return bar;
  }

  return (
    <div className="sticky top-0 z-30 max-md:top-[var(--mobile-market-topbar-h)] border-b border-slate-200/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:top-0">
      {bar}
    </div>
  );
}

export { SearchField, CartButton };

