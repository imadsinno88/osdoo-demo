import {
  normalizeModifiers,
  renderModifiers,
} from "../../utils/modifierDisplay";
import { usePosSettings } from "../../context/PosSettingsContext";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";

export default function PosTicketLine({
  line,
  onIncrease,
  onDecrease,
  onRemove,
}) {
  const settings = usePosSettings();
  const primaryCode = getPrimaryCurrencyCode(settings);
  const unitPrice = Number(line?.unit_price || 0);
  const quantity = Number(line?.quantity || 0);
  const lineTotal = unitPrice * quantity;

  const modifierLabel = renderModifiers(
    normalizeModifiers({ selected_options: line?.selected_options })
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-slate-900">
            {line?.name || "Item"}
          </p>
          {modifierLabel ? (
            <p className="mt-0.5 break-words text-[11px] font-medium leading-snug text-slate-500">
              {modifierLabel}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-slate-500">
            {formatMoney(unitPrice, primaryCode)} each
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRemove?.(line.cartLineId)}
          aria-label="Remove line"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-red-50 hover:text-[var(--color-primary)]"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => onDecrease?.(line.cartLineId)}
            aria-label="Decrease quantity"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <span className="text-base font-bold leading-none">−</span>
          </button>
          <span className="w-8 text-center text-sm font-extrabold tabular-nums text-slate-900">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => onIncrease?.(line.cartLineId)}
            aria-label="Increase quantity"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <span className="text-base font-bold leading-none">+</span>
          </button>
        </div>

        <span className="text-sm font-extrabold tabular-nums text-slate-900">
          {formatMoney(lineTotal, primaryCode)}
        </span>
      </div>
    </div>
  );
}

