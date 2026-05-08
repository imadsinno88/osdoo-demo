import { Link } from "react-router-dom";

/**
 * Settings — Payments
 *
 * Navigation entry that points owners to the full-page gateway / MontyPay
 * editor. Custom pay-to methods and checkout toggles stay on General +
 * Advanced (see copy on that page); this route is only a clear path here.
 */
export default function SettingsPaymentsPage() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
        Settings
      </p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        Payment setup (gateway)
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
        <span className="font-semibold text-slate-800">Settings → General</span>{" "}
        covers day-to-day checkout toggles, Stripe Connect, and custom pay-to
        methods (with their own save buttons). This separate page is for{" "}
        <span className="font-semibold text-slate-800">
          MontyPay and gateway fields
        </span>{" "}
        — credentials, “show card”, and the integration contract.
      </p>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-500">
        Cash / Whish toggles can appear in both places; they update the same
        account—save on whichever page you use last.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          to="/dashboard/payment-settings"
          className="ui-btn ui-btn--primary font-bold"
        >
          Open Payment setup
        </Link>
        <Link
          to="/dashboard/settings/restaurant"
          className="ui-btn ui-btn--secondary font-semibold"
        >
          Back to General
        </Link>
      </div>
    </section>
  );
}

