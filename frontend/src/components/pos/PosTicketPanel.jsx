import { usePosCart } from "../../context/PosCartContext";
import { usePosSettings } from "../../context/PosSettingsContext";
import {
  formatMoney,
  getPrimaryCurrencyCode,
  getSecondaryDisplay,
} from "../../utils/currency";
import PosTicketLine from "./PosTicketLine";

export default function PosTicketPanel({
  onCharge,
  submitting = false,
  message = null,
}) {
  const {
    lines,
    itemCount,
    subtotal,
    total,
    increaseQuantity,
    decreaseQuantity,
    removeLine,
    clearAll,
  } = usePosCart();

  const settings = usePosSettings();
  const primaryCode = getPrimaryCurrencyCode(settings);
  const fmt = (v) => formatMoney(Number(v || 0), primaryCode);
  const subtotalSecondary = getSecondaryDisplay(subtotal, settings);
  const totalSecondary = getSecondaryDisplay(total, settings);

  const hasLines = lines.length > 0;
  const chargeDisabled = !hasLines || submitting || typeof onCharge !== "function";
  const clearDisabled = !hasLines || submitting;
  const chargeLabel = submitting ? "Processing..." : `Charge ${fmt(total)}`;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[radial-gradient(circle_at_top_right,_rgba(239,68,68,0.2),_transparent_60%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-5 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-200/90">
          Current Ticket
        </p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black">Ticket</h2>
          <span className="inline-flex min-w-[28px] items-center justify-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-white">
            {itemCount}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {!hasLines ? (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
              Empty ticket
            </p>
            <h3 className="mt-2 text-base font-extrabold text-slate-900">
              Tap items to add them
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Add lines from the catalog on the left to build this ticket.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {lines.map((line) => (
              <PosTicketLine
                key={line.cartLineId}
                line={line}
                onIncrease={increaseQuantity}
                onDecrease={decreaseQuantity}
                onRemove={removeLine}
              />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-4">
        <div className="flex items-start justify-between gap-2 text-sm">
          <span className="font-bold text-slate-600">Subtotal</span>
          <div className="flex flex-col items-end">
            <span className="font-extrabold tabular-nums text-slate-900">
              {fmt(subtotal)}
            </span>
            {subtotalSecondary ? (
              <span className="mt-0.5 text-[11px] font-semibold tabular-nums text-slate-500">
                {subtotalSecondary}
              </span>
            ) : null}
          </div>
        </div>
        <div className="mt-2 flex items-start justify-between gap-2 text-base">
          <span className="font-extrabold text-slate-900">Total</span>
          <div className="flex flex-col items-end">
            <span className="text-lg font-black tabular-nums text-slate-900">
              {fmt(total)}
            </span>
            {totalSecondary ? (
              <span className="mt-0.5 text-[11px] font-semibold tabular-nums text-slate-500">
                {totalSecondary}
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
          <button
            type="button"
            onClick={clearAll}
            disabled={clearDisabled}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={typeof onCharge === "function" ? onCharge : undefined}
            disabled={chargeDisabled}
            aria-disabled={chargeDisabled ? "true" : "false"}
            aria-busy={submitting ? "true" : "false"}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : null}
            <span>{chargeLabel}</span>
          </button>
        </div>

        {message ? (
          <div
            role="status"
            aria-live="polite"
            className={
              message.type === "success"
                ? "mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
                : "mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
            }
          >
            {message.text}
          </div>
        ) : (
          <p className="mt-2 text-[11px] font-medium leading-relaxed text-slate-500">
            Cash is charged at the counter. Change due is calculated from cash
            received.
          </p>
        )}
      </div>
    </div>
  );
}

