import { useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";

function IconPinSmall() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-4 w-4 shrink-0 text-[var(--color-primary)]"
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

function IconBell() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-[18px] w-[18px] text-slate-600"
      aria-hidden
    >
      <path
        d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M10.3 21a1.94 1.94 0 0 0 3.4 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconCart() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-[18px] w-[18px] text-slate-600"
      aria-hidden
    >
      <path
        d="M9 2h6l1 3h4.5L18 15H8L5.5 5H4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="19.5" r="1.25" fill="currentColor" />
      <circle cx="16" cy="19.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

/**
 * Mobile-only compact utility strip for the public Discover page.
 * Desktop is hidden via parent; no layout impact on lg+.
 */
export default function DiscoverMobileTopBar({
  platformName,
  showLocationLabel = true,
  /** When set, use locationPrefix + locationEmphasis instead of platform name as the city. */
  truthfulLocationLabel = false,
  locationPrefix = null,
  locationEmphasis = "Set your delivery location",
  onLocationPress,
  onCartPress,
  /** When set (e.g. grocery cart), overrides CartContext badge count. */
  cartBadgeCount,
  /**
   * When true, only the delivery location control is shown (full width).
   * Hides top notifications + cart — use when the page already has cart in its own bar (e.g. public menu).
   */
  locationOnly = false,
}) {
  const navigate = useNavigate();
  const { itemCount } = useCart();
  const displayCount =
    cartBadgeCount !== undefined && cartBadgeCount !== null
      ? Number(cartBadgeCount)
      : itemCount;
  const legacyAreaLabel = platformName || "your area";

  function handleCartClick() {
    if (typeof onCartPress === "function") {
      onCartPress();
      return;
    }
    navigate("/cart");
  }

  return (
    <div className="fixed inset-x-0 top-0 z-50 h-[var(--mobile-market-topbar-h)] border-b border-slate-200/90 bg-white/95 backdrop-blur-md md:hidden">
      <div className="mx-auto flex h-full max-w-[1440px] items-center gap-2 px-4 sm:px-6">
        {showLocationLabel ? (
          <button
            type="button"
            onClick={
              onLocationPress ||
              (() => window.scrollTo({ top: 0, behavior: "smooth" }))
            }
            className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-left transition hover:border-slate-300"
            aria-label="Delivery area"
          >
            <IconPinSmall />
            <span className="truncate text-[12px] font-semibold text-slate-600">
              {truthfulLocationLabel ? (
                locationPrefix ? (
                  <>
                    {locationPrefix}
                    <span className="font-bold text-slate-900">
                      {locationEmphasis}
                    </span>
                  </>
                ) : (
                  <span className="font-bold text-slate-900">
                    {locationEmphasis}
                  </span>
                )
              ) : (
                <>
                  Delivering to{" "}
                  <span className="font-bold text-slate-900">
                    {legacyAreaLabel}
                  </span>
                </>
              )}
            </span>
          </button>
        ) : (
          <div className="min-w-0 flex-1" aria-hidden />
        )}

        {!locationOnly ? (
          <>
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              aria-label="Notifications (coming soon)"
              title="Notifications coming soon"
            >
              <IconBell />
            </button>

            <button
              type="button"
              onClick={handleCartClick}
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 transition hover:border-[color:var(--color-primary)]/40 hover:text-[var(--color-primary)]"
              aria-label={
                displayCount > 0
                  ? `Cart, ${displayCount} items`
                  : "Cart — browse menus to add items"
              }
            >
              <IconCart />
              {displayCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-black text-white shadow-sm">
                  {displayCount > 99 ? "99+" : displayCount}
                </span>
              ) : null}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

