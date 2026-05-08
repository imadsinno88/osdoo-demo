import { useMemo } from "react";
import { formatCurrency } from "../utils/currency";
import PosActions from "./PosActions";

const DEFAULT_DINING_OPTIONS = [
  { value: "counter", label: "Counter" },
  { value: "dine_in", label: "Dine-in" },
  { value: "delivery", label: "Delivery" },
];

function buildTableOptions(mode) {
  if (mode !== "dine_in") {
    return [{ value: "POS", label: "POS" }];
  }
  const items = [{ value: "POS", label: "POS" }];
  for (let i = 1; i <= 30; i += 1) {
    const v = `T${i}`;
    items.push({ value: v, label: `Table ${i}` });
  }
  return items;
}

function shortAddress(value) {
  const s = String(value || "").trim();
  if (!s) return "";
  return s.length > 64 ? `${s.slice(0, 61)}…` : s;
}

function IconUserPlus() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" y1="8" x2="19" y2="14" />
      <line x1="22" y1="11" x2="16" y2="11" />
    </svg>
  );
}

function IconMapPin() {
  return (
    <svg
      className="h-3 w-3"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export default function OrderPanel({
  lines = [],
  diningMode = "counter",
  diningOptions = DEFAULT_DINING_OPTIONS,
  onDiningModeChange,
  tableLabel = "POS",
  onTableLabelChange,
  tableOptions = null,
  orderNumber,
  itemCount = 0,
  onNewTicket,
  selectedCustomer = null,
  onClearSelectedCustomer,
  onOpenCustomerTools,
  onOpenCreateCustomer,
  onIncrease,
  onDecrease,
  onDelete,
  subtotal = 0,
  total = 0,
  grandTotal = 0,
  currency = "USD",
  discountType = "fixed",
  discountValue = "",
  onDiscountTypeChange,
  onDiscountValueChange,
  vatEnabled = false,
  vatLabel = "VAT",
  vatAmount = 0,
  submitting = false,
  onKotPrint,
  onDraft,
  onBillPayment,
  onBillPrint,
  onReviewOrder,
  showDraft = true,
  draftLabel = "Draft",
  lineNotes = {},
  onLineNoteChange,
}) {
  const safeLines = Array.isArray(lines) ? lines : [];
  const isDelivery = diningMode === "delivery";

  // Mirror PosLayout clamped discount logic so the summary display is consistent.
  const rawDiscountInput = Number(discountValue || 0);
  const normalizedDiscountInput = Number.isFinite(rawDiscountInput)
    ? Math.max(0, rawDiscountInput)
    : 0;
  const rawSubtotal = Number(subtotal || 0);
  const discountAmount =
    discountType === "percent"
      ? (rawSubtotal * Math.min(100, normalizedDiscountInput)) / 100
      : normalizedDiscountInput;
  const clampedDiscount = Math.min(rawSubtotal, discountAmount);

  const resolvedTableOptions = useMemo(() => {
    if (Array.isArray(tableOptions) && tableOptions.length > 0) {
      return tableOptions;
    }
    return buildTableOptions(diningMode);
  }, [tableOptions, diningMode]);
  const showTableSelect = diningMode === "dine_in";
  const addr = shortAddress(selectedCustomer?.address);
  const hasOrderNumber =
    orderNumber !== null &&
    orderNumber !== undefined &&
    String(orderNumber).trim() !== "" &&
    String(orderNumber).trim() !== "—";
  const previewLines = safeLines.slice(0, 2);
  const remainingItems = Math.max(0, safeLines.length - previewLines.length);
  const totalLabel = formatCurrency(Number(grandTotal || total || 0), currency);
  const hasItems = safeLines.length > 0;

  return (
    <aside className="flex h-full min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:w-full xl:max-w-md xl:shrink-0">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-3 py-3 sm:px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">Ticket</h2>
              <p className="text-sm font-semibold text-slate-500">
                {itemCount} items
              </p>
            </div>
            {hasOrderNumber ? (
              <p className="mt-1 text-[11px] font-medium text-slate-400">
                Order #{orderNumber}
              </p>
            ) : null}
          </div>
          <div className="flex items-start gap-2">
            <div className="text-right">
              <p className="text-base font-extrabold text-[var(--color-primary)]">
                {totalLabel}
              </p>
            </div>
          <button
            type="button"
            onClick={() => onNewTicket?.()}
            disabled={submitting}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-700 transition hover:border-[var(--color-primary)]/30 hover:text-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            New
          </button>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-b border-slate-200 px-3 py-2.5 sm:px-4">
        <div className="grid grid-cols-3 gap-1.5">
          {diningOptions.map((option) => {
            const active = diningMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onDiningModeChange(option.value)}
                className={`rounded-lg border px-2 py-2 text-[11px] font-extrabold uppercase tracking-wide transition ${
                  active
                    ? "border-[var(--color-primary)] bg-[color:color-mix(in_srgb,var(--color-primary)_10%,white)] text-[var(--color-secondary)]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-[color:var(--color-primary)]/30 hover:text-[var(--color-secondary)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="shrink-0 border-b border-slate-200 px-3 py-3 sm:px-4">
        <div className="space-y-2">
          {diningMode === "counter" ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-medium text-slate-600">
              Counter sale
            </div>
          ) : null}

          {showTableSelect ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Table
              </p>
              <select
                value={tableLabel}
                onChange={(e) => onTableLabelChange(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
              >
                {resolvedTableOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {isDelivery && !selectedCustomer ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Delivery customer required
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenCustomerTools?.()}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)] active:scale-[0.98]"
                >
                  <IconUserPlus />
                  Select
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreateCustomer?.()}
                  className="flex items-center justify-center rounded-lg border border-amber-300 bg-white px-2 py-2 text-[11px] font-extrabold uppercase tracking-wide text-amber-800 transition hover:bg-amber-100 active:scale-[0.98]"
                >
                  New
                </button>
                <button
                  type="button"
                  onClick={() => onClearSelectedCustomer?.()}
                  className="flex items-center justify-center rounded-lg border border-amber-300 bg-white px-2 py-2 text-[11px] font-extrabold uppercase tracking-wide text-amber-800 transition hover:bg-amber-100 active:scale-[0.98]"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : null}

          {selectedCustomer ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/90 px-3 py-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                    {isDelivery ? "Delivery customer" : "Customer"}
                  </p>
                  <p className="mt-1 line-clamp-1 font-bold text-emerald-950">
                    {selectedCustomer.name || "—"}
                  </p>
                  <p className="line-clamp-1 text-emerald-800">
                    {selectedCustomer.phone || "—"}
                  </p>
                  {addr ? (
                    <p className="line-clamp-2 text-emerald-700">{addr}</p>
                  ) : isDelivery ? (
                    <button
                      type="button"
                      onClick={() => onOpenCustomerTools?.()}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-1 text-[11px] font-bold text-emerald-700 transition hover:border-emerald-400 hover:bg-emerald-50 active:scale-[0.98]"
                    >
                      <IconMapPin />
                      + Add Address
                    </button>
                  ) : null}
                </div>
                <div className="grid shrink-0 grid-cols-3 gap-1">
                  {isDelivery ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenCustomerTools?.()}
                        className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800 transition hover:bg-emerald-100"
                      >
                        Select
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCreateCustomer?.()}
                        className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800 transition hover:bg-emerald-100"
                      >
                        New
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onClearSelectedCustomer?.()}
                    className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800 transition hover:bg-emerald-100"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          ) : !isDelivery && diningMode !== "counter" ? (
            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-500">
              No customer attached to this ticket.
            </p>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3">
            <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 sm:px-4">
              Items
            </p>
            {hasItems ? (
              <button
                type="button"
                onClick={onReviewOrder}
                className="px-3 py-2 text-[11px] font-bold text-[var(--color-primary)] transition hover:text-[var(--color-secondary)] sm:px-4"
              >
                Review order
              </button>
            ) : null}
          </div>
          <div className="border-t border-slate-200 p-3 sm:p-4">
            {!hasItems ? (
              <div className="flex min-h-[7rem] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-center text-sm text-slate-500">
                Add products from the catalog.
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
              <div className="space-y-2">
                {previewLines.map((line) => {
                  const lineTotal =
                    Number(line?.subtotal ?? line?.total ?? Number(line?.unit_price || 0) * Number(line?.quantity || 0));
                  const note = String(lineNotes?.[line.cartLineId] || "");
                  return (
                    <div
                      key={line.cartLineId}
                      className="flex flex-col gap-1 rounded-lg bg-white px-3 py-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {line?.name || "Item"}
                          </p>
                          <p className="text-xs text-slate-500">
                            Qty {Number(line?.quantity || 0)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-extrabold text-slate-900">
                          {formatCurrency(lineTotal, currency)}
                        </p>
                      </div>
                      {typeof onLineNoteChange === "function" ? (
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => onLineNoteChange(line.cartLineId, e.target.value)}
                          placeholder="Note…"
                          className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:bg-white focus:ring-1 focus:ring-[color:var(--color-primary)]/20"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {remainingItems > 0 ? (
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  + {remainingItems} more items
                </p>
              ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white p-3 sm:p-4">
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Summary
          </p>
          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={discountType}
                onChange={(e) => onDiscountTypeChange?.(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
              >
                <option value="fixed">Discount ($)</option>
                <option value="percent">Discount (%)</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountValue}
                onChange={(e) => onDiscountValueChange?.(e.target.value)}
                placeholder={discountType === "percent" ? "0-100" : "0.00"}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-600">Subtotal</span>
              <span className="font-bold text-slate-900">
                {formatCurrency(rawSubtotal, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-600">Discount</span>
              <span className="font-bold text-slate-900">
                {formatCurrency(clampedDiscount, currency)}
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
                {formatCurrency(Number(grandTotal || total || 0), currency)}
              </span>
            </div>
          </div>

          <p className="pt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Actions
          </p>
          <PosActions
            submitting={submitting}
            onKotPrint={onKotPrint}
            onDraft={onDraft}
            onBillPayment={onBillPayment}
            onBillPrint={onBillPrint}
            showDraft={showDraft}
            draftLabel={draftLabel}
          />
        </div>
      </div>
    </aside>
  );
}
