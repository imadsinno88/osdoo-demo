import PosItemCard from "./PosItemCard";

export default function PosItemGrid({
  items,
  loading,
  error,
  onAddItem,
  onRetry,
  /** Shown in the empty state eyebrow: "Menu" (food) vs "Products" (grocery). */
  catalogLabel = "Menu",
  /** Optional copy under the empty state title. */
  emptyStateHint = null,
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-3xl border border-slate-200 bg-white"
          >
            <div className="aspect-[4/3] w-full bg-slate-100" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-3/4 rounded bg-slate-100" />
              <div className="h-3 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-bold text-red-700">{error}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center justify-center rounded-2xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 transition hover:bg-red-100"
          >
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          {catalogLabel}
        </p>
        <h3 className="mt-2 text-xl font-extrabold text-slate-900">
          No items available
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          {emptyStateHint ||
            "Add items from the Items page or make existing items available to see them on the POS screen."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <PosItemCard key={item.id} item={item} onAdd={onAddItem} />
      ))}
    </div>
  );
}

