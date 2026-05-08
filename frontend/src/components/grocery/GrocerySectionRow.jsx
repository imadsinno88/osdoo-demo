import GroceryProductCard from "./GroceryProductCard";

/**
 * GrocerySectionRow — a homepage product row.
 *
 * Renders one themed section (e.g. "Fruit & Veg Favorites") as a
 * title + optional "All items" action + a horizontally scrolling
 * row of compact GroceryProductCard instances.
 *
 * Intentionally minimal — no internal state. All cart actions and
 * currency settings are passed down so one single source of truth
 * (the page) drives every product tile across every section.
 *
 * Layout:
 *   - Horizontal snap-scrolling on every breakpoint.
 *   - Scrollbar hidden visually; still fully keyboard-accessible via
 *     native focus + arrow-key scrolling.
 */

export default function GrocerySectionRow({
  id,
  title,
  kicker,
  subtitle,
  items = [],
  onAdd,
  onIncrease,
  onDecrease,
  getQuantity,
  currencySettings,
  onSeeAll,
}) {
  const safeItems = Array.isArray(items) ? items : [];
  if (safeItems.length === 0) return null;

  return (
    <section
      id={id}
      aria-label={title}
      className="mx-auto max-w-6xl scroll-mt-40 px-4 pt-7 sm:px-6"
    >
      <div className="mb-3.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {kicker ? (
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
              {kicker}
            </p>
          ) : null}
          <h2 className="truncate text-lg font-black text-slate-900 sm:text-xl">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
              {subtitle}
            </p>
          ) : null}
        </div>
        {onSeeAll ? (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-50"
          >
            All items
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

      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {safeItems.map((item) => (
          <GroceryProductCard
            key={item.id}
            product={item}
            quantity={getQuantity ? getQuantity(item.id) : 0}
            onAdd={onAdd}
            onIncrease={onIncrease}
            onDecrease={onDecrease}
            currencySettings={currencySettings}
            compact
          />
        ))}
      </div>
    </section>
  );
}

