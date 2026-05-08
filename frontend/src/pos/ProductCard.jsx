import { memo } from "react";
import { formatCurrency } from "../utils/currency";

function ProductCard({ item, currency, onAdd, pending }) {
  function handleCardActivate() {
    if (pending) return;
    onAdd(item);
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={handleCardActivate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardActivate();
        }
      }}
      className="group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition duration-150 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-red-100"
    >
      <div className="relative h-[118px] w-full shrink-0 overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 sm:h-[124px]">
        {item?.image ? (
          <img
            src={item.image}
            alt={item?.name || "Product"}
            loading="lazy"
            className="h-full w-full object-cover object-center transition duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white/80 text-slate-500">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
                <circle cx="9" cy="10" r="1.4" />
                <path d="M20.5 15l-4.2-4.2a1 1 0 0 0-1.4 0L9 17" />
              </svg>
            </div>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 p-2 pb-8">
        <p className="line-clamp-1 text-xs font-bold leading-tight text-slate-900">
          {item?.name || "Item"}
        </p>
        <p className="mt-1 text-xs font-extrabold text-slate-800 tabular-nums">
          {formatCurrency(Number(item?.price || 0), currency)}
        </p>
      </div>
      <div className="absolute bottom-1.5 right-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!pending) onAdd(item);
          }}
          disabled={pending}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--color-primary)] text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
          aria-label={`Add ${item?.name || "item"}`}
        >
          +
        </button>
      </div>
    </article>
  );
}

export default memo(ProductCard);

