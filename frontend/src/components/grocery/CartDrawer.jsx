import { useEffect, useMemo, useState } from "react";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";

/**
 * Grocery UI — slide-in Cart Drawer.
 *
 * Mobile-first:
 *   - On small screens: slides up from the bottom, occupies most of
 *     the viewport height, with rounded top corners.
 *   - On >= sm screens: slides in from the right, full-height panel.
 *
 * No checkout, no payment, no order submission — just a review surface
 * for the grocery cart with inline quantity controls.
 */

function ProductImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  return (
    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100">
      {showImage ? (
        <img
          src={src}
          alt={alt || ""}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-red-400">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="h-6 w-6"
          >
            <path
              d="M4 7h16l-1.5 11.5A2 2 0 0 1 16.52 20H7.48a2 2 0 0 1-1.98-1.5L4 7zM8 7V5a4 4 0 0 1 8 0v2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

function StepperButton({ onClick, ariaLabel, kind = "secondary", children }) {
  const base =
    "inline-flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition active:scale-95";
  const styles =
    kind === "primary"
      ? "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
      : "bg-white text-red-700 border border-red-200 hover:bg-red-50";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`${base} ${styles}`}
    >
      {children}
    </button>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-4 w-4">
      <path
        d="M8 4v8M4 8h8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-4 w-4">
      <path d="M4 8h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
      <path
        d="M4 6h12M9 3h2a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1zm-3 3l.8 10a2 2 0 0 0 2 1.9h4.4a2 2 0 0 0 2-1.9L15 6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CartDrawer({
  open,
  onClose,
  items = [],
  total = 0,
  onIncrease,
  onDecrease,
  onRemove,
  onClear,
  // Optional. When provided, the footer Checkout button becomes active
  // and triggers this callback (typically a navigate to the grocery
  // checkout page). When omitted the button stays disabled with a
  // "Soon" badge for backward compatibility with any callsite that
  // doesn't wire checkout yet.
  onCheckout,
  /** Restaurant block from public menu API — used for base currency display. */
  currencySettings = null,
}) {
  const primaryCode = getPrimaryCurrencyCode(currencySettings);
  const fmt = useMemo(
    () => (value) => formatMoney(Number(value || 0), primaryCode),
    [primaryCode]
  );

  // Lock body scroll while the drawer is open. Restored on close or
  // unmount. Safe in SSR / non-browser environments.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Close on Escape for desktop keyboard users.
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const safeItems = Array.isArray(items) ? items : [];
  const totalCount = safeItems.reduce(
    (sum, line) => sum + (Number(line?.quantity) || 0),
    0
  );
  const empty = safeItems.length === 0;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <button
        type="button"
        aria-label="Close cart"
        onClick={onClose}
        className="absolute inset-0 h-full w-full bg-slate-900/60 backdrop-blur-sm"
      />

      <div
        className="relative flex h-[88vh] w-full flex-col overflow-hidden rounded-t-[32px] border border-slate-200 bg-white shadow-[0_-24px_60px_rgba(15,23,42,0.2)] sm:h-full sm:w-[420px] sm:max-w-[90vw] sm:rounded-l-[32px] sm:rounded-tr-none sm:border-l sm:shadow-[0_0_60px_rgba(15,23,42,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 bg-[radial-gradient(circle_at_top_right,_rgba(239,68,68,0.22),_transparent_60%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-200/90">
              Your Cart
            </p>
            <h2 className="mt-0.5 truncate text-lg font-black">
              {empty
                ? "Cart is empty"
                : `${totalCount} item${totalCount === 1 ? "" : "s"}`}
            </h2>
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
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path
                d="M5 5l10 10M15 5L5 15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-4">
          {empty ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-[var(--color-primary)]">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="h-8 w-8"
                >
                  <path
                    d="M4 7h16l-1.5 11.5A2 2 0 0 1 16.52 20H7.48a2 2 0 0 1-1.98-1.5L4 7zM8 7V5a4 4 0 0 1 8 0v2"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <p className="text-sm font-bold text-slate-800">
                Nothing here yet
              </p>
              <p className="max-w-[220px] text-xs leading-relaxed text-slate-500">
                Browse the shop and tap the + button on any product to start
                your cart.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {safeItems.map((line) => (
                <li
                  key={line.id}
                  className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_4px_16px_rgba(15,23,42,0.05)]"
                >
                  <ProductImage src={line.image} alt={line.name} />

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="line-clamp-2 text-sm font-extrabold leading-snug text-slate-900"
                        title={line.name}
                      >
                        {line.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove?.(line.id)}
                        aria-label={`Remove ${line.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <TrashIcon />
                      </button>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <span className="tabular-nums">
                        {fmt(line.price)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Line {fmt(line.price * line.quantity)}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2">
                        <StepperButton
                          onClick={() => onDecrease?.(line.id)}
                          ariaLabel={`Decrease ${line.name}`}
                        >
                          <MinusIcon />
                        </StepperButton>
                        <span className="min-w-[1.75rem] text-center text-sm font-black tabular-nums text-slate-900">
                          {line.quantity}
                        </span>
                        <StepperButton
                          onClick={() => onIncrease?.(line.id)}
                          ariaLabel={`Increase ${line.name}`}
                          kind="primary"
                        >
                          <PlusIcon />
                        </StepperButton>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="border-t border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
              Subtotal
            </p>
            <p className="text-xl font-black tabular-nums text-slate-900">
              {fmt(total)}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
            <button
              type="button"
              onClick={onClear}
              disabled={empty}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear cart
            </button>
            {onCheckout ? (
              <button
                type="button"
                onClick={onCheckout}
                disabled={empty}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>Checkout</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{fmt(total)}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Checkout coming soon"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>Checkout</span>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.18em]">
                  Soon
                </span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

