import { formatCurrency } from "../../utils/currency";

function optionSummary(line) {
  const options = Array.isArray(line?.selected_options) ? line.selected_options : [];
  if (options.length === 0) return "";
  return options
    .map((option) => option?.group_name ? `${option.group_name}: ${option.name}` : option?.name)
    .filter(Boolean)
    .join(" • ");
}

export default function PosReviewModal({
  open,
  lines = [],
  itemCount = 0,
  subtotal = 0,
  discount = 0,
  vatEnabled = false,
  vatLabel = "VAT",
  vatAmount = 0,
  total = 0,
  currency = "USD",
  submitting = false,
  onClose,
  onIncrease,
  onDecrease,
  onDelete,
  onContinueToPayment,
}) {
  if (!open) return null;

  const safeLines = Array.isArray(lines) ? lines : [];

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/50 px-4 py-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Review order"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-black text-slate-900">Review Order</h2>
              <p className="mt-1 text-sm text-slate-500">
                {itemCount} items · {formatCurrency(Number(total || 0), currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
              aria-label="Close review order"
            >
              <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        <div className="min-h-[16rem] flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {safeLines.length === 0 ? (
            <div className="flex h-full min-h-[12rem] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-sm text-slate-500">
              Add products from the catalog.
            </div>
          ) : (
            <div className="space-y-3">
              {safeLines.map((line) => {
                const unitPrice = Number(line?.unit_price || 0);
                const quantity = Number(line?.quantity || 0);
                const lineTotal = unitPrice * quantity;
                const optionsText = optionSummary(line);

                return (
                  <article
                    key={line.cartLineId}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {line?.name || "Item"}
                        </p>
                        {optionsText ? (
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {optionsText}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDelete?.(line.cartLineId)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove item"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 6l12 12M18 6l-12 12" />
                        </svg>
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => onDecrease?.(line.cartLineId)}
                          className="inline-flex h-8 w-8 items-center justify-center text-sm font-extrabold text-slate-700 transition hover:bg-slate-100"
                        >
                          −
                        </button>
                        <span className="min-w-[2rem] text-center text-sm font-bold text-slate-900">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onIncrease?.(line.cartLineId)}
                          className="inline-flex h-8 w-8 items-center justify-center text-sm font-extrabold text-slate-700 transition hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-xs font-semibold text-slate-500">
                          {formatCurrency(unitPrice, currency)} each
                        </p>
                        <p className="text-sm font-extrabold text-slate-900">
                          {formatCurrency(lineTotal, currency)}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-5">
          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-600">Subtotal</span>
              <span className="font-bold text-slate-900">
                {formatCurrency(Number(subtotal || 0), currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-600">Discount</span>
              <span className="font-bold text-slate-900">
                {formatCurrency(Number(discount || 0), currency)}
              </span>
            </div>
            {vatEnabled ? (
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-600">{vatLabel}</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(Number(vatAmount || 0), currency)}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-sm">
              <span className="font-extrabold text-slate-900">Total</span>
              <span className="font-extrabold text-[var(--color-primary)]">
                {formatCurrency(Number(total || 0), currency)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onContinueToPayment}
              disabled={safeLines.length === 0 || submitting}
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Continue to payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
