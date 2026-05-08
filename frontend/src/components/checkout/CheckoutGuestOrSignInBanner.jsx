import { Link } from "react-router-dom";

/**
 * Shown on public checkout for guests only (not signed-in customers).
 * Does not block the form — guest flow remains one click away.
 */
export default function CheckoutGuestOrSignInBanner({
  signInTo,
  guestAcknowledged,
  onContinueAsGuest,
  disabled,
}) {
  if (guestAcknowledged) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Guest checkout
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white px-4 py-4 shadow-sm sm:px-5 sm:py-5">
      <h2 className="text-base font-black text-slate-900 sm:text-lg">
        Checkout your way
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Continue as guest or sign in to save addresses and track orders.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          disabled={disabled}
          onClick={onContinueAsGuest}
          className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 sm:flex-none sm:min-w-[10rem]"
        >
          Continue as guest
        </button>
        <Link
          to="/login/customer"
          state={{ from: signInTo }}
          className="inline-flex flex-1 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--color-secondary)] sm:flex-none sm:min-w-[10rem]"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

