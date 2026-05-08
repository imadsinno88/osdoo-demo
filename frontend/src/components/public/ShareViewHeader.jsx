import ShareModeButton from "./ShareModeButton";

/**
 * Compact header for `?view=share` on public menu/shop — no marketplace chrome.
 */
export default function ShareViewHeader({
  restaurantName = "Restaurant",
  coverImageUrl = null,
  logoUrl = null,
  startOrderTargetId = "osdoo-start-order",
  showShareButton = true,
  /** Grocery/shop: keep cart accessible when shell + storefront headers are hidden in share view. */
  onOpenCart = null,
  cartItemCount = 0,
  searchValue = "",
  onSearchChange = null,
  searchPlaceholder = "Search",
}) {
  function handleStartOrder() {
    document
      .getElementById(startOrderTargetId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-3 py-3 shadow-sm sm:px-4">
      {coverImageUrl ? (
        <div className="mb-2.5 h-20 w-full overflow-hidden rounded-xl bg-slate-100 sm:h-24">
          <img
            src={coverImageUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {logoUrl ? (
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img
                  src={logoUrl}
                  alt=""
                  className="h-full w-full object-contain p-0.5"
                />
              </div>
            ) : null}
            <h1 className="truncate text-base font-black leading-tight text-slate-900 sm:text-lg">
              {restaurantName}
            </h1>
          </div>
          <p className="mt-1 text-[12px] font-medium text-slate-500 sm:text-sm">
            Order directly from {restaurantName}
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-1.5">
          {typeof onOpenCart === "function" ? (
            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-[color:var(--color-primary)]/35 hover:text-[var(--color-secondary)] active:scale-95 sm:h-10 sm:w-10"
              aria-label="Open cart"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M6 7h12l-1.5 10.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8L6 7z" />
                <path d="M9 7V5a3 3 0 0 1 6 0v2" />
              </svg>
              {cartItemCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--color-primary)] px-0.5 text-[9px] font-extrabold text-white">
                  {cartItemCount > 99 ? "99+" : cartItemCount}
                </span>
              ) : null}
            </button>
          ) : null}
          {showShareButton ? (
            <ShareModeButton
              title="Copy share link"
              className="shrink-0"
            />
          ) : null}
        </div>
      </div>

      {typeof onSearchChange === "function" ? (
        <label className="mt-2.5 block">
          <span className="sr-only">Search menu</span>
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-3 text-sm font-semibold text-slate-900 shadow-sm outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            autoComplete="off"
          />
        </label>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleStartOrder}
          className="inline-flex items-center justify-center rounded-full bg-[var(--color-primary)] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[var(--color-secondary)] active:scale-[0.99] sm:px-4 sm:text-sm"
        >
          Start order
        </button>
        <p className="text-[11px] text-slate-400 sm:text-xs">
          Browse below, then add items to your cart.
        </p>
      </div>
    </header>
  );
}

