import { useEffect, useMemo, useRef, useState } from "react";
import { usePosSettings } from "../../context/PosSettingsContext";
import {
  formatMoney,
  getPrimaryAmountPrefix,
  getPrimaryCurrencyCode,
  getSecondaryDisplay,
} from "../../utils/currency";

/**
 * POS Phase 1 (Step 5) — payment collection modal.
 *
 * This component is UX only: it collects `cash_received` from the cashier,
 * previews change, and forwards the final amount to the caller via
 * `onConfirm(cashReceived)`. The actual order creation still goes through
 * the existing `createPosOrder` service (see PosPage.handleConfirmPayment).
 *
 * Phase 1 scope:
 *   - Cash is the only enabled method.
 *   - Confirm is blocked unless `cashReceived >= total`.
 *   - No Stripe / MontyPay / refunds / split-payments here.
 */

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCashInput(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return "";
  return parsed.toFixed(2);
}

function computeQuickAmounts(total) {
  const safeTotal = toNumber(total);
  const bumps = [5, 10, 20, 50];
  const rounded = [];

  bumps.forEach((bump) => {
    const next = Math.ceil((safeTotal + 0.0001) / bump) * bump;
    if (!rounded.includes(next) && next > safeTotal) {
      rounded.push(next);
    }
  });

  return rounded.slice(0, 4);
}

export default function PosPaymentModal({
  open,
  total,
  submitting = false,
  error = null,
  onClose,
  onConfirm,
}) {
  const safeTotal = toNumber(total);
  const [method, setMethod] = useState("cash");
  const [cashInput, setCashInput] = useState("");
  const inputRef = useRef(null);
  const settings = usePosSettings();
  const primaryCode = getPrimaryCurrencyCode(settings);
  const cashPrefix = getPrimaryAmountPrefix(settings);
  const fmt = (v) => formatMoney(toNumber(v), primaryCode);

  useEffect(() => {
    if (open) {
      setMethod("cash");
      setCashInput(safeTotal > 0 ? safeTotal.toFixed(2) : "");
    }
  }, [open, safeTotal]);

  useEffect(() => {
    if (open && inputRef.current) {
      const id = window.setTimeout(() => {
        try {
          inputRef.current?.focus();
          inputRef.current?.select();
        } catch {
          // ignore focus errors (e.g. unmounted)
        }
      }, 50);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  const cashReceived = useMemo(() => toNumber(cashInput), [cashInput]);
  const change = useMemo(
    () => Number((cashReceived - safeTotal).toFixed(2)),
    [cashReceived, safeTotal]
  );
  const insufficient = cashReceived < safeTotal;

  const quickAmounts = useMemo(() => computeQuickAmounts(safeTotal), [safeTotal]);

  // Secondary conversions are cosmetic. Confirm still uses the primary
  // cash amount the cashier entered, in the business base currency.
  const totalSecondary = getSecondaryDisplay(safeTotal, settings);

  function handleCashChange(event) {
    const raw = event.target.value;

    if (raw === "") {
      setCashInput("");
      return;
    }

    const cleaned = raw.replace(/,/g, ".").replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    const normalized =
      parts.length <= 1
        ? parts[0]
        : `${parts[0]}.${parts.slice(1).join("").slice(0, 2)}`;

    setCashInput(normalized);
  }

  function handleCashBlur() {
    if (cashInput === "") return;
    const formatted = formatCashInput(cashInput);
    if (formatted !== "") {
      setCashInput(formatted);
    }
  }

  function handleQuickAmount(amount) {
    setCashInput(toNumber(amount).toFixed(2));
  }

  function handleExact() {
    setCashInput(safeTotal.toFixed(2));
  }

  function handleClear() {
    setCashInput("");
    if (inputRef.current) {
      try {
        inputRef.current.focus();
      } catch {
        // ignore
      }
    }
  }

  function handleConfirm() {
    if (insufficient || submitting) return;
    if (typeof onConfirm === "function") {
      onConfirm(Number(cashReceived.toFixed(2)));
    }
  }

  function handleBackdropClick() {
    if (submitting) return;
    if (typeof onClose === "function") onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/55 px-3 py-3 backdrop-blur-[2px] sm:items-center sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Collect payment"
      onClick={handleBackdropClick}
    >
      <div
        className="flex max-h-[min(88dvh,640px)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-200/80">
                Payment
              </p>
              <h2 className="text-base font-extrabold">Cash in</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          <div className="rounded-xl bg-slate-100 px-3 py-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Due</p>
            <p className="text-2xl font-black tabular-nums text-slate-900 sm:text-3xl">
              {fmt(safeTotal)}
            </p>
            {totalSecondary ? (
              <p className="mt-0.5 text-xs font-medium tabular-nums text-slate-500">{totalSecondary}</p>
            ) : null}
          </div>

          <div className="mt-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Method</p>
            <button
              type="button"
              onClick={() => setMethod("cash")}
              aria-pressed={method === "cash"}
              className="mt-1.5 w-full rounded-xl border-2 border-red-200 bg-red-50/80 px-3 py-2 text-center text-xs font-bold text-red-900"
            >
              Cash
            </button>
          </div>

          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Received</p>
              <button
                type="button"
                onClick={handleClear}
                disabled={submitting || cashInput === ""}
                className="text-[10px] font-bold text-slate-500 hover:text-slate-800 disabled:opacity-40"
              >
                Clear
              </button>
            </div>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-lg font-bold text-slate-400 sm:text-xl"
              >
                {cashPrefix}
              </span>
              <input
                ref={inputRef}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={cashInput}
                onChange={handleCashChange}
                onBlur={handleCashBlur}
                disabled={submitting}
                placeholder="0.00"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white pl-12 pr-3 text-right text-2xl font-black tabular-nums text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:opacity-60 sm:h-14 sm:text-3xl"
              />
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5 sm:gap-2">
              <button
                type="button"
                onClick={handleExact}
                disabled={submitting || safeTotal <= 0}
                className="rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Exact
              </button>
              {quickAmounts.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => handleQuickAmount(amount)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  {fmt(amount)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-1 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">Total</span>
              <span className="font-bold tabular-nums text-slate-900">{fmt(safeTotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">Received</span>
              <span className="font-bold tabular-nums text-slate-900">
                {cashInput === "" ? "—" : fmt(cashReceived)}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200/80 pt-1.5">
              <span className="font-extrabold text-slate-900">Change</span>
              <span
                className={
                  insufficient
                    ? "font-extrabold tabular-nums text-rose-600"
                    : change > 0
                      ? "font-extrabold tabular-nums text-emerald-600"
                      : "font-extrabold tabular-nums text-slate-900"
                }
              >
                {insufficient ? `-${fmt(safeTotal - cashReceived)}` : fmt(change)}
              </span>
            </div>
            {insufficient ? (
              <p className="pt-0.5 text-[11px] font-medium text-rose-600">
                Enter at least {fmt(safeTotal)} to confirm.
              </p>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800"
            >
              {error}
            </div>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-stretch sm:gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="order-2 inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1 sm:w-28"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting || insufficient || safeTotal <= 0}
              aria-busy={submitting ? "true" : "false"}
              className="order-1 inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-3 text-sm font-extrabold text-white shadow-sm hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:order-2"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : null}
              <span>Confirm {fmt(safeTotal)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
