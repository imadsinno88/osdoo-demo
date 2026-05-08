import { useState } from "react";
import { normalizeMediaUrl } from "../../utils/mediaUrl";

/**
 * GroceryCategoryGrid — "Shop by category" visual tiles.
 *
 * Each tile renders a rounded square (aspect-square) with the
 * category image when available, and a soft gradient fallback tinted
 * with the category's first-letter initial when the image is missing
 * or fails to load. The tile footer shows the category name and a
 * small items-count hint.
 *
 * Interaction:
 *   - Tapping a tile calls `onSelect(categoryId)`.
 *   - No internal state beyond the per-tile image-failure flag.
 *
 * Layout:
 *   - Horizontal snap-scroll on mobile so tiles feel native on touch.
 *   - Responsive grid on larger breakpoints so the full set is
 *     visible without scrolling.
 */

function CategoryFallback({ rounded = "rounded-3xl", iconSize = "h-6 w-6" }) {
  return (
    <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-slate-50 ${rounded}`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-500 shadow-inner ring-1 ring-slate-200">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={iconSize}>
          <path
            d="M5 7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 16.5v-9Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="9" cy="10" r="1.3" fill="currentColor" />
          <path
            d="m7.5 16 3.2-3.2a1 1 0 0 1 1.4 0l1.3 1.3a1 1 0 0 0 1.4 0L16.5 12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  );
}

function CategoryTile({ category, onSelect, active = false }) {
  const [failed, setFailed] = useState(false);
  const name = category?.name || "Category";
  const normalizedImage = normalizeMediaUrl(category?.image);
  const showImage = Boolean(normalizedImage) && !failed;
  const itemsCount = Number(category?.items_count);

  return (
    <button
      type="button"
      onClick={() => onSelect?.(category?.id)}
      className={`group flex w-[132px] shrink-0 snap-start flex-col items-center text-center transition active:scale-[0.98] sm:w-auto ${
        active ? "scale-[0.99]" : ""
      }`.trim()}
      aria-label={`Browse ${name}`}
    >
      <div
        className={`relative aspect-[0.94] w-full overflow-hidden rounded-[30px] border bg-white shadow-[0_10px_28px_rgba(15,23,42,0.07)] transition group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_36px_rgba(15,23,42,0.12)] ${
          active
            ? "border-[color:var(--color-primary)]/35 ring-4 ring-[color:var(--color-primary)]/10"
            : "border-slate-100"
        }`.trim()}
      >
        {showImage ? (
          <img
            src={normalizedImage}
            alt={name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition duration-300 md:group-hover:scale-[1.03]"
          />
        ) : (
          <CategoryFallback />
        )}
      </div>

      <p
        className="mt-2.5 line-clamp-2 min-h-[2.35rem] text-[13px] font-extrabold leading-tight text-slate-800 sm:text-[13px]"
        title={name}
      >
        {name}
      </p>
      {Number.isFinite(itemsCount) && itemsCount > 0 ? (
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
          {itemsCount} item{itemsCount === 1 ? "" : "s"}
        </p>
      ) : null}
    </button>
  );
}

function CategoryChip({ category, onSelect, active = false }) {
  const [failed, setFailed] = useState(false);
  const name = category?.name || "Category";
  const normalizedImage = normalizeMediaUrl(category?.image);
  const showImage = Boolean(normalizedImage) && !failed;
  const itemsCount = Number(category?.items_count);

  return (
    <button
      type="button"
      onClick={() => onSelect?.(category?.id)}
      className={`group flex shrink-0 snap-start items-center gap-3 rounded-full border px-2.5 py-2 pr-4 text-left shadow-sm transition active:scale-[0.98] ${
        active
          ? "border-[color:var(--color-primary)]/30 bg-[color:var(--color-primary)]/8 text-slate-900 ring-4 ring-[color:var(--color-primary)]/10"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
      }`.trim()}
      aria-label={`Browse ${name}`}
    >
      <span className={`h-12 w-12 overflow-hidden rounded-full border bg-white ${
        active ? "border-[color:var(--color-primary)]/20" : "border-slate-200"
      }`}>
        {showImage ? (
          <img
            src={normalizedImage}
            alt={name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition duration-300 md:group-hover:scale-[1.04]"
          />
        ) : (
          <CategoryFallback rounded="rounded-full" iconSize="h-[18px] w-[18px]" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-black">{name}</span>
        {Number.isFinite(itemsCount) && itemsCount > 0 ? (
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {itemsCount} item{itemsCount === 1 ? "" : "s"}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export default function GroceryCategoryGrid({
  categories = [],
  onSelect,
  onViewAll,
  variant = "cards",
  activeCategoryId = null,
  eyebrow = "Browse",
  title = "Shop by category",
  description = "",
}) {
  const safe = Array.isArray(categories) ? categories.filter(Boolean) : [];

  if (safe.length === 0) return null;

  return (
    <section
      aria-label="Shop by category"
      className="mx-auto max-w-6xl px-4 pt-7 sm:px-6"
    >
      <div className="mb-3.5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
            {eyebrow}
          </p>
          <h2 className="text-lg font-black text-slate-900 sm:text-xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500 sm:text-sm">
              {description}
            </p>
          ) : null}
        </div>
        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-50"
          >
            All categories
            <svg
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="h-3.5 w-3.5"
            >
              <path
                d="M6 3l5 5-5 5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
      </div>

      {variant === "chips" ? (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {safe.map((category) => (
            <CategoryChip
              key={category.id}
              category={category}
              onSelect={onSelect}
              active={Number(category?.id) === Number(activeCategoryId)}
            />
          ))}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1.5 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {safe.map((category) => (
            <CategoryTile
              key={category.id}
              category={category}
              onSelect={onSelect}
              active={Number(category?.id) === Number(activeCategoryId)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

