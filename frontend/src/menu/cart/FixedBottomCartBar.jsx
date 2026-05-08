import { Link } from "react-router-dom";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";

/**
 * FixedBottomCartBar — full-width fixed bottom bar.
 * Used by: fast_food, cafe, mado
 */
export default function FixedBottomCartBar({ theme, restaurant, itemCount, subtotal, isShareView = false }) {
  if (!itemCount) return null;

  const primary = theme?.primaryColor || "#0ea5e9";
  const accent = theme?.accentColor || "#f97316";
  const bottomOffset = isShareView
    ? "env(safe-area-inset-bottom, 0px)"
    : "calc(4.5rem + env(safe-area-inset-bottom, 0px))";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 md:hidden"
      style={{ bottom: bottomOffset }}
    >
      <div className="pointer-events-auto border-t px-3 py-2" style={{ backgroundColor: theme?.palette?.surface, borderColor: theme?.palette?.border }}>
        <Link
          to="/cart"
          className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 shadow-sm transition-all duration-150 active:scale-[0.98]"
          style={{ backgroundColor: accent, color: "#ffffff" }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 text-[11px] font-black"
            >
              {itemCount}
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">Order total</p>
              <p className="text-sm font-black tabular-nums">
                {formatMoney(Number(subtotal || 0), getPrimaryCurrencyCode(restaurant))}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-extrabold">
            Order now →
          </span>
        </Link>
      </div>
    </div>
  );
}
