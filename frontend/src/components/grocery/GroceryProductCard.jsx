import { useState } from "react";
import {
  formatMoney,
  getPrimaryCurrencyCode,
  getSecondaryDisplay,
} from "../../utils/currency";
import { normalizeMediaUrl } from "../../utils/mediaUrl";

/**
 * GroceryProductCard — single grocery product tile.
 *
 * Works in both the responsive grid and inside a horizontally
 * scrolling section row. Mobile-first, rounded, soft-shadow.
 *
 * Supported product fields (all optional / safe-to-be-missing):
 *   - id:             required key
 *   - name:           product name
 *   - price:          numeric, the list / original price
 *   - discount_price: numeric, the sale price. Treated as active only
 *                     when > 0 and strictly less than `price`.
 *   - is_on_sale:     boolean, additional "deal" marker (not strictly
 *                     required — the price comparison is authoritative)
 *   - image:          optional, fallback icon rendered otherwise
 *   - unit / weight / pack / size: optional metadata. The card shows
 *                     the first non-empty value found, falls back to
 *                     a muted em-dash placeholder.
 *
 * Discount UX:
 *   - A red "-NN%" pill sits in the top-left of the image when a valid
 *     discount is detected.
 *   - Old price renders line-through in muted slate, new price in
 *     emerald (green) for recognizable "deal" semantics, matching
 *     common grocery conventions.
 *
 * Cart UX (unchanged):
 *   - Floating circular "+" button pinned to the image's bottom-right
 *     corner when quantity is 0; swapped in-place for a compact
 *     stepper when quantity > 0.
 *
 * Currency:
 *   - Primary price uses `formatMoney` with the shop’s base currency when
 *     `currencySettings` includes `base_currency` (from the public menu API).
 *   - `currencySettings` (when provided) runs through the shared
 *     `getSecondaryDisplay()` helper to produce the optional
 *     secondary line (e.g. `≈ LBP 447,500`). The helper auto-returns
 *     `null` when secondary currency isn't enabled, so the line stays
 *     invisible for restaurants that haven't opted in.
 */

/**
 * Compute effective pricing for display. Single source of truth so
 * the card + deals section + any future caller stay consistent.
 *
 * Returns an object:
 *   {
 *     listPrice:       number — the original price (falls back to 0)
 *     effectivePrice:  number — what the customer actually pays
 *     hasDiscount:     boolean
 *     discountPercent: integer 1-99 when discounted, else 0
 *   }
 */
export function resolveProductPricing(product) {
  const list = Number(product?.price);
  const discount = Number(product?.discount_price);

  const safeList = Number.isFinite(list) && list >= 0 ? list : 0;
  const hasDiscount =
    Number.isFinite(discount) && discount > 0 && discount < safeList;

  const effective = hasDiscount ? discount : safeList;

  let percent = 0;
  if (hasDiscount && safeList > 0) {
    percent = Math.round(((safeList - discount) / safeList) * 100);
    if (percent < 1) percent = 1;
    if (percent > 99) percent = 99;
  }

  return {
    listPrice: safeList,
    effectivePrice: effective,
    hasDiscount,
    discountPercent: percent,
  };
}

/** Lightweight helper used by the Deals section in PublicShopPage. */
export function isDealProduct(product) {
  if (!product) return false;
  if (product.is_on_sale === true) return true;
  return resolveProductPricing(product).hasDiscount;
}

/**
 * Pull a human-readable unit/weight/pack hint off the product.
 * Accepts common field names so the card stays useful even if the
 * backend later starts populating grocery metadata without touching
 * this component.
 */
function resolveUnit(product) {
  if (!product) return null;
  const candidates = [
    product.unit,
    product.weight,
    product.pack,
    product.size,
  ];
  for (const value of candidates) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}

function ImageOrFallback({ src, alt }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div className="relative aspect-[0.95] w-full overflow-hidden rounded-[18px] bg-slate-50">
      {showImage ? (
        <img
          src={src}
          alt={alt || "Product image"}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition duration-300 md:group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-slate-50 text-slate-300">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="h-9 w-9"
          >
            <rect x="2" y="7" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

function DiscountBadge({ percent, label }) {
  const text =
    typeof label === "string" && label.trim() !== ""
      ? label.trim()
      : percent && percent > 0
      ? `-${percent}%`
      : "";

  if (!text) return null;

  return (
    <span className="inline-flex items-center rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] text-white shadow-sm">
      {text}
    </span>
  );
}

function AddButton({ name, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Add ${name} to cart`}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-md transition hover:bg-[var(--color-primary-hover)] active:scale-95"
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path
          d="M8 4v8M4 8h8"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

function Stepper({ name, quantity, onIncrease, onDecrease }) {
  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full border border-red-200/90 bg-white p-0.5 shadow-sm"
      role="group"
      aria-label={`Quantity for ${name}`}
    >
      <button
        type="button"
        onClick={onDecrease}
        aria-label={`Decrease ${name}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-red-700 transition hover:bg-red-50 active:scale-95"
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="h-3.5 w-3.5"
        >
          <path
            d="M4 8h8"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <span
        className="min-w-[1.5rem] text-center text-sm font-black tabular-nums text-red-800"
        aria-live="polite"
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrease}
        aria-label={`Increase ${name}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-primary)] text-white transition hover:bg-[var(--color-primary-hover)] active:scale-95"
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="h-3.5 w-3.5"
        >
          <path
            d="M8 4v8M4 8h8"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

export default function GroceryProductCard({
  product,
  quantity = 0,
  onAdd,
  onIncrease,
  onDecrease,
  currencySettings,
  compact = false,
}) {
  if (!product || product.id === undefined || product.id === null) return null;

  const name = product.name || "Item";
  const unit = resolveUnit(product);
  const { listPrice, effectivePrice, hasDiscount, discountPercent } =
    resolveProductPricing(product);
  const inCart = quantity > 0;
  const isAvailable = Boolean(product?.is_available ?? product?.available ?? true);

  const primaryCode = getPrimaryCurrencyCode(currencySettings);
  const fmt = (v) => formatMoney(Number(v || 0), primaryCode);

  const secondary = getSecondaryDisplay(effectivePrice, currencySettings);

  const rootWidth = compact
    ? "w-[148px] shrink-0 snap-start sm:w-[164px]"
    : "w-full";

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-[22px] border bg-white p-2.5 shadow-sm transition hover:shadow-md ${rootWidth} ${
        hasDiscount ? "border-emerald-200/90" : "border-slate-200/90"
      } ${
        !isAvailable ? "opacity-95" : ""
      }`.trim()}
    >
      <div className="relative">
        <ImageOrFallback src={normalizeMediaUrl(product.image)} alt={name} />

        {!isAvailable ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-start p-2">
            <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">
              Out of stock
            </span>
          </div>
        ) : null}

        {hasDiscount ? (
          <div className="pointer-events-none absolute inset-0 flex items-start justify-start p-2">
            <DiscountBadge percent={discountPercent} label={product?.discount_label} />
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-0 flex items-end justify-end p-2">
          <div className="pointer-events-auto">
            {inCart ? (
              <Stepper
                name={name}
                quantity={quantity}
                onIncrease={() => onIncrease?.(product.id)}
                onDecrease={() => onDecrease?.(product.id)}
              />
            ) : isAvailable ? (
              <AddButton name={name} onClick={() => onAdd?.(product)} />
            ) : (
              <span className="inline-flex items-center rounded-full bg-white/92 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 shadow-sm">
                Unavailable
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-1 flex-col">
        <h3
          className="line-clamp-2 min-h-[2.4rem] text-[13px] font-extrabold leading-snug text-slate-900"
          title={name}
        >
          {name}
        </h3>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
          {unit || "—"}
        </p>

        <div className="mt-auto pt-2.5">
          {hasDiscount ? (
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="text-base font-black tabular-nums text-emerald-600">
                {fmt(effectivePrice)}
              </p>
              <p className="text-xs font-semibold tabular-nums text-slate-400 line-through">
                {fmt(listPrice)}
              </p>
            </div>
          ) : (
            <p className="text-base font-black tabular-nums text-red-700">
              {fmt(effectivePrice)}
            </p>
          )}
          {secondary ? (
            <p className="mt-0.5 text-[11px] font-bold tabular-nums text-slate-400">
              {secondary}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
