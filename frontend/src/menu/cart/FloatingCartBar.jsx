import { Link } from "react-router-dom";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";

/**
 * FloatingCartBar — floating pill that appears when cart has items.
 * Used by: modern, dark_premium, brand_story
 */
export default function FloatingCartBar({ theme, restaurant, itemCount, subtotal, isShareView = false }) {
  if (!itemCount) return null;

  const bottomOffset = isShareView
    ? "calc(0.75rem + env(safe-area-inset-bottom, 0px))"
    : "calc(5.5rem + env(safe-area-inset-bottom, 0px))";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 md:hidden"
      style={{ bottom: bottomOffset }}
    >
      <Link
        to="/cart"
        className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 shadow-[0_8px_32px_rgba(15,23,42,0.22)] transition-all duration-150 active:scale-[0.98]"
        style={theme?.cartBar?.style}
      >
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide" style={theme?.cartBar?.mutedStyle}>
            {itemCount} item{itemCount !== 1 ? "s" : ""}
          </p>
          <p className="text-sm font-black tabular-nums" style={theme?.cartBar?.priceStyle}>
            {formatMoney(Number(subtotal || 0), getPrimaryCurrencyCode(restaurant))}
          </p>
        </div>
        <span className="shrink-0 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-extrabold backdrop-blur-sm">
          View cart →
        </span>
      </Link>
    </div>
  );
}
