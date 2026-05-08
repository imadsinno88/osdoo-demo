import { useEffect, useMemo, useRef, useState } from "react";
import {
  normalizeModifiers,
  renderModifiers,
} from "../../utils/modifierDisplay";
import { usePosSettings } from "../../context/PosSettingsContext";
import {
  formatMoney,
  getExchangeRateLabel,
  getPrimaryCurrencyCode,
  getSecondaryDisplay,
} from "../../utils/currency";
import { resolveStorageAssetUrl } from "../../utils/mediaUrl";

/**
 * POS Phase 1 (Step 6 / A1 + A2) — receipt preview + thermal-ready print.
 *
 * Driven entirely by the transformed server response from
 * PosOrderController::transformOrder — no data-structure changes, no
 * backend changes, no external libraries.
 *
 * Phase A1 (this file) — logo support:
 *   - If `restaurant.logo` (or `logo_url` / `image`) exists, render an
 *     <img> centered at the top, max-height 60px, object-fit contain.
 *   - If no logo, fall back to the uppercase restaurant name.
 *   - Logo relies on the image itself; no color coding is used for
 *     information, so the receipt stays readable on thermal printers.
 *
 * Phase A2 (this file) — thermal layout:
 *   - Supports 58mm and 80mm paper widths via `.receipt-58` / `.receipt-80`.
 *   - Receives an optional `receiptWidth` prop ("58" | "80"), defaulting
 *     to "80". An in-modal pill toggle lets the cashier switch before
 *     printing without reopening the modal.
 *   - On-screen preview uses CSS `mm` units so the preview matches the
 *     printed width roughly 1:1.
 *   - Monospace, tight spacing, right-aligned numbers.
 *
 * Print isolation is unchanged:
 *   body * { visibility: hidden } + only `.pos-receipt-print` visible.
 *
 * Out of scope (per build brief):
 *   - PDF export
 *   - thermal printer driver integration (ESC/POS, raw sockets)
 *   - logo upload UI
 */

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const datePart = date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
  const timePart = date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return `${datePart} ${timePart}`;
}

function buildModifierLabel(options) {
  if (!Array.isArray(options) || options.length === 0) return "";
  return renderModifiers(normalizeModifiers({ selected_options: options }));
}

function readReceiptItems(order) {
  if (!order || !Array.isArray(order.items)) return [];

  return order.items.map((item) => {
    const quantity = toNumber(item?.quantity) || 1;
    const unitPrice = toNumber(item?.unit_price ?? item?.price);
    const subtotal = toNumber(item?.total_price ?? item?.subtotal ?? unitPrice * quantity);

    return {
      id: item?.id,
      name: item?.name || item?.item_name || "Item",
      quantity,
      unitPrice,
      subtotal,
      modifierLabel: buildModifierLabel(item?.options ?? item?.selected_options),
    };
  });
}

function buildLogoCandidates(settings, restaurant) {
  const rawCandidates = [
    settings?.receipt_logo_url,
    settings?.logo_url,
    restaurant?.logo,
    restaurant?.logo_url,
    restaurant?.image,
    restaurant?.settings?.logo_url,
    settings?.platform_logo,
    restaurant?.platform_logo,
  ];

  const seen = new Set();

  return rawCandidates
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .map((value) => resolveStorageAssetUrl(value))
    .filter((value) => {
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
}

function normalizeWidth(value) {
  const str = String(value || "80");
  return str === "58" ? "58" : "80";
}

/**
 * Resolve the initial paper width for the receipt modal.
 *
 * Priority (highest → lowest):
 *   1. Explicit `receiptWidth` prop passed to this component. Kept for
 *      backward compatibility with any callsite that may already hard-code
 *      a width.
 *   2. `settings.receipt_width` from the owner's POS settings.
 *   3. Hard-coded "80" fallback.
 *
 * The cashier can still override per-print via the in-modal width pill.
 */
function resolveInitialWidth(receiptWidth, settings) {
  if (receiptWidth !== undefined && receiptWidth !== null) {
    return normalizeWidth(receiptWidth);
  }
  if (settings?.receipt_width !== undefined && settings?.receipt_width !== null) {
    return normalizeWidth(settings.receipt_width);
  }
  return "80";
}

export default function PosReceiptModal({
  open,
  order,
  restaurant,
  receiptWidth,
  autoPrint = false,
  cashierName,
  onClose,
}) {
  const settings = usePosSettings();
  const primaryCode = getPrimaryCurrencyCode(settings);
  const fmt = useMemo(
    () => (value) => formatMoney(toNumber(value), primaryCode),
    [primaryCode]
  );
  const [width, setWidth] = useState(() =>
    resolveInitialWidth(receiptWidth, settings)
  );
  const [logoIndex, setLogoIndex] = useState(0);
  const autoPrintedRef = useRef(false);
  const logoCandidates = useMemo(
    () => buildLogoCandidates(settings, restaurant),
    [settings, restaurant]
  );

  useEffect(() => {
    if (open) {
      setWidth(resolveInitialWidth(receiptWidth, settings));
      setLogoIndex(0);
    } else {
      // Re-arm auto-print when the modal is closed so the next order
      // that reopens the modal triggers exactly one print dialog.
      autoPrintedRef.current = false;
    }
  }, [open, receiptWidth, settings, order?.order_number]);

  useEffect(() => {
    setLogoIndex(0);
  }, [logoCandidates]);

  // POS Settings — Auto Print Receipt.
  // When `auto_print_receipt` is enabled and the receipt modal opens,
  // trigger `window.print()` once. The manual Print button remains
  // available for re-prints (that path simply bypasses this effect).
  useEffect(() => {
    if (!open || !order) return;
    if (!autoPrint && !settings?.auto_print_receipt) return;
    if (autoPrintedRef.current) return;

    autoPrintedRef.current = true;
    let timeoutId = null;
    let firstFrameId = null;
    let secondFrameId = null;
    let cancelled = false;

    const runPrint = () => {
      if (cancelled) return;
      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        try {
          window.print();
        } catch {
          // no-op in non-browser environments
        } finally {
          autoPrintedRef.current = false;
        }
      }, 120);
    };

    firstFrameId = window.requestAnimationFrame(() => {
      secondFrameId = window.requestAnimationFrame(runPrint);
    });

    return () => {
      cancelled = true;
      if (firstFrameId !== null) {
        window.cancelAnimationFrame(firstFrameId);
      }
      if (secondFrameId !== null) {
        window.cancelAnimationFrame(secondFrameId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [open, order, settings?.auto_print_receipt, autoPrint]);

  const receiptItems = useMemo(() => readReceiptItems(order), [order]);

  if (!open || !order) return null;

  const restaurantName =
    restaurant?.name || restaurant?.restaurant_name || "Restaurant";

  // POS Settings — Show Logo on Receipt.
  // When the owner disables `show_receipt_logo`, the receipt falls back
  // to the uppercase restaurant name regardless of whether a logo URL is
  // available. Default (undefined) is treated as enabled to match the
  // backend default.
  const logoEnabled = settings?.show_receipt_logo !== false;
  const logoSrc =
    logoEnabled && logoIndex < logoCandidates.length
      ? logoCandidates[logoIndex]
      : null;
  const orderNumber = order?.order_number || "—";
  const dateTime =
    formatDateTime(order?.created_at) || formatDateTime(Date.now());

  const subtotal = toNumber(order?.subtotal);
  const total = toNumber(order?.total);
  const deliveryFee = toNumber(order?.delivery_fee);
  const orderType = String(order?.delivery_type || "pos").toUpperCase();
  const vatEnabled = Boolean(order?.vat_enabled);
  const vatLabel = String(order?.vat_label || "VAT");
  const vatPercentage = toNumber(order?.vat_percentage);
  const vatAmount = toNumber(order?.vat_amount);
  const vatIncluded = Boolean(order?.vat_included_in_prices);
  const paymentMethod = String(order?.payment_method || "cash").toUpperCase();
  const paymentStatus = String(order?.payment_status || "").trim();
  const discountAmount = toNumber(order?.discount_amount);
  const cashierLine = String(cashierName || "").trim();
  const customerLineName = String(order?.customer_name || "").trim();
  const customerLinePhone = String(order?.customer_phone || "").trim();
  const cashReceived =
    order?.cash_received !== null && order?.cash_received !== undefined
      ? toNumber(order.cash_received)
      : null;
  const cashChange =
    order?.cash_change !== null && order?.cash_change !== undefined
      ? toNumber(order.cash_change)
      : null;

  const widthClass = width === "58" ? "receipt-58" : "receipt-80";
  const previewWidth = width === "58" ? "58mm" : "80mm";

  // Currency System — Phase C2 (Display Layer).
  // Receipt-only display of secondary currency amounts. These values
  // are never sent back to the server, never re-computed into the
  // order. The source of truth remains `order.total` (primary) — the
  // rate is applied here purely for customer-facing presentation.
  const totalSecondary = getSecondaryDisplay(total, settings);
  const rateLabel = getExchangeRateLabel(settings);

  function handlePrint() {
    try {
      window.print();
    } catch {
      // no-op in non-browser environments
    }
  }

  return (
    <div
      className="pos-receipt-overlay fixed inset-0 z-[120] flex items-end justify-center bg-slate-900/60 px-4 py-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Order receipt"
      onClick={onClose}
    >
      <style>{`
        /* ---- On-screen receipt (monospace, thermal-like) ---- */
        .pos-receipt-print {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
          line-height: 1.35;
          color: #0f172a;
          background: #ffffff;
        }
        .pos-receipt-print .receipt-mono {
          font-family: inherit;
        }
        .pos-receipt-print .num {
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }

        /* ---- Print isolation & thermal widths ---- */
        @media print {
          body * {
            visibility: hidden !important;
          }
          .pos-receipt-print,
          .pos-receipt-print * {
            visibility: visible !important;
          }
          .pos-receipt-print-chrome {
            display: none !important;
          }
          .pos-receipt-overlay {
            position: static !important;
            inset: auto !important;
            display: block !important;
            background: transparent !important;
            backdrop-filter: none !important;
            padding: 0 !important;
          }

          /* Kill fancy desktop chrome on the receipt card itself */
          .pos-receipt-print {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #000000 !important;
          }

          /* Thermal widths */
          .pos-receipt-print.receipt-80 {
            width: 80mm !important;
            max-width: 80mm !important;
            padding: 4mm !important;
            font-size: 10pt !important;
          }
          .pos-receipt-print.receipt-58 {
            width: 58mm !important;
            max-width: 58mm !important;
            padding: 3mm !important;
            font-size: 9pt !important;
          }

          /* Minimal page margins — most thermal drivers ignore this but
             it gives a sensible fallback on desktop printers. */
          @page {
            margin: 2mm;
          }

          .pos-receipt-print .receipt-title {
            font-weight: 800 !important;
          }
          .pos-receipt-print img.receipt-logo {
            max-height: 60px !important;
            max-width: 100% !important;
            width: auto !important;
            height: auto !important;
            object-fit: contain !important;
            display: block !important;
            margin: 0 auto !important;
          }
          .pos-receipt-print table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          .pos-receipt-print table td {
            padding: 1px 0 !important;
            vertical-align: top !important;
            word-break: break-word !important;
          }
          .pos-receipt-print .receipt-divider {
            border-top: 1px dashed #000 !important;
            margin: 4px 0 !important;
          }
          .pos-receipt-print .receipt-mod {
            color: #000 !important;
          }
          /* 58mm is tight — give item names more room by shrinking qty col */
          .pos-receipt-print.receipt-58 td.col-qty {
            padding-right: 2px !important;
          }
        }
      `}</style>

      <div
        className="flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pos-receipt-print-chrome flex items-center justify-between gap-3 bg-[radial-gradient(circle_at_top_right,_rgba(239,68,68,0.2),_transparent_60%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-4 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-200/90">
              Receipt
            </p>
            <h2 className="mt-0.5 text-lg font-black">Order Complete</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4"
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

        <div className="pos-receipt-print-chrome flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-5 py-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Paper width
          </span>
          <div
            role="group"
            aria-label="Receipt paper width"
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1"
          >
            {["58", "80"].map((w) => {
              const active = width === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWidth(w)}
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-full bg-[var(--color-primary)] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.15em] text-white shadow-sm"
                      : "rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.15em] text-slate-500 hover:text-slate-700"
                  }
                >
                  {w}mm
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-100/90 px-3 py-4 sm:px-4">
          <div
            className={`pos-receipt-print ${widthClass} mx-auto w-full max-w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-900 shadow-sm sm:p-4`}
            style={{ maxWidth: previewWidth }}
          >
            <div className="text-center">
              {logoSrc ? (
                <>
                  <img
                    src={logoSrc}
                    alt={restaurantName}
                    onError={() => setLogoIndex((current) => current + 1)}
                    className="receipt-logo mx-auto block"
                    style={{
                      maxHeight: "56px",
                      maxWidth: "100%",
                      width: "auto",
                      height: "auto",
                      objectFit: "contain",
                    }}
                  />
                  <p className="mt-1.5 text-[11px] font-bold leading-tight text-slate-800">
                    {restaurantName}
                  </p>
                </>
              ) : (
                <p className="receipt-title text-[15px] font-black uppercase leading-snug tracking-wide text-slate-900">
                  {restaurantName}
                </p>
              )}
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Receipt
              </p>
            </div>

            <div className="receipt-divider my-2 border-t border-dashed border-slate-300" />

            <table className="w-full text-[11px]">
              <tbody>
                <tr>
                  <td className="font-bold text-slate-600">Order</td>
                  <td className="num text-right font-extrabold">
                    {orderNumber}
                  </td>
                </tr>
                <tr>
                  <td className="font-bold text-slate-600">Date</td>
                  <td className="num text-right font-semibold">
                    {dateTime}
                  </td>
                </tr>
                {cashierLine ? (
                  <tr>
                    <td className="font-bold text-slate-600">Cashier</td>
                    <td className="text-right font-semibold leading-tight">{cashierLine}</td>
                  </tr>
                ) : null}
                <tr>
                  <td className="font-bold text-slate-600">Type</td>
                  <td className="num text-right font-semibold">{orderType}</td>
                </tr>
                {customerLineName || customerLinePhone ? (
                  <tr>
                    <td className="align-top font-bold text-slate-600">Customer</td>
                    <td className="text-right text-[10px] font-semibold leading-snug text-slate-800">
                      {customerLineName ? <div>{customerLineName}</div> : null}
                      {customerLinePhone ? <div className="num text-slate-600">{customerLinePhone}</div> : null}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>

            <div className="receipt-divider my-2 border-t border-dashed border-slate-300" />

            {receiptItems.length === 0 ? (
              <p className="text-center text-[11px] font-semibold text-slate-500">
                No items on this order.
              </p>
            ) : (
              <table className="w-full text-[11px]">
                <tbody>
                  {receiptItems.map((line, index) => (
                    <tr key={line.id ?? index} className="align-top">
                      <td className="col-qty pr-2 num font-extrabold">
                        {line.quantity}×
                      </td>
                      <td className="pr-2">
                        <div className="font-bold">{line.name}</div>
                        {line.modifierLabel ? (
                          <div className="receipt-mod mt-0.5 text-[10px] font-medium leading-snug text-slate-600">
                            {line.modifierLabel}
                          </div>
                        ) : null}
                        <div className="mt-0.5 num text-[10px] font-semibold text-slate-500">
                          {fmt(line.unitPrice)} ea
                        </div>
                      </td>
                      <td className="num text-right font-extrabold">
                        {fmt(line.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="receipt-divider my-2 border-t border-dashed border-slate-300" />

            <table className="w-full text-[11px]">
              <tbody>
                {subtotal > 0 && Math.abs(subtotal - total) > 0.004 ? (
                  <tr>
                    <td className="font-bold text-slate-600">Subtotal</td>
                    <td className="num text-right font-extrabold">
                      {fmt(subtotal)}
                    </td>
                  </tr>
                ) : null}
                {deliveryFee > 0 ? (
                  <tr>
                    <td className="font-bold text-slate-600">Delivery fee</td>
                    <td className="num text-right font-extrabold">
                      {fmt(deliveryFee)}
                    </td>
                  </tr>
                ) : null}
                {discountAmount > 0 ? (
                  <tr>
                    <td className="font-bold text-slate-600">Discount</td>
                    <td className="num text-right font-extrabold">-{fmt(discountAmount)}</td>
                  </tr>
                ) : null}
                {vatEnabled ? (
                  <tr>
                    <td className="font-bold text-slate-600">
                      {vatIncluded ? "VAT included" : vatLabel} ({vatPercentage}%)
                    </td>
                    <td className="num text-right font-extrabold">
                      {fmt(vatAmount)}
                    </td>
                  </tr>
                ) : null}
                <tr>
                  <td className="pt-1 text-[12px] font-black">Total</td>
                  <td className="num pt-1 text-right text-[12px] font-black">
                    {fmt(total)}
                  </td>
                </tr>
                {totalSecondary ? (
                  <tr>
                    <td className="pt-0.5 text-[10px] font-semibold text-slate-600">
                      &nbsp;
                    </td>
                    <td className="num pt-0.5 text-right text-[10px] font-semibold text-slate-600">
                      {totalSecondary}
                    </td>
                  </tr>
                ) : null}
                {rateLabel ? (
                  <tr>
                    <td className="pt-0.5 text-[10px] font-semibold text-slate-500">
                      Rate
                    </td>
                    <td className="num pt-0.5 text-right text-[10px] font-semibold text-slate-500">
                      {rateLabel}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>

            <div className="receipt-divider my-2 border-t border-dashed border-slate-300" />

            <table className="w-full text-[11px]">
              <tbody>
                <tr>
                  <td className="font-bold text-slate-600">Method</td>
                  <td className="num text-right font-extrabold">
                    {paymentMethod}
                  </td>
                </tr>
                {paymentStatus ? (
                  <tr>
                    <td className="font-bold text-slate-600">Status</td>
                    <td className="num text-right font-extrabold">
                      {paymentStatus.toUpperCase()}
                    </td>
                  </tr>
                ) : null}
                {cashReceived !== null ? (
                  <tr>
                    <td className="font-bold text-slate-600">Cash</td>
                    <td className="num text-right font-extrabold">
                      {fmt(cashReceived)}
                    </td>
                  </tr>
                ) : null}
                {cashChange !== null ? (
                  <tr>
                    <td className="font-bold text-slate-600">Change</td>
                    <td className="num text-right font-extrabold">
                      {fmt(cashChange)}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>

            <div className="receipt-divider my-2 border-t border-dashed border-slate-300" />

            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Thank you
            </p>
          </div>
        </div>

        <div className="pos-receipt-print-chrome border-t border-slate-200 bg-white px-5 py-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Close
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)]"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  d="M6 4h8v4H6V4zm-2 6h12a1 1 0 011 1v4a1 1 0 01-1 1h-2v2H6v-2H4a1 1 0 01-1-1v-4a1 1 0 011-1zm2 3h8v4H6v-4z"
                  fill="currentColor"
                />
              </svg>
              <span>Print Receipt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
