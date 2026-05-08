import { Link } from "react-router-dom";

/**
 * Centered "upgrade required" state for owner dashboard when a plan / override
 * does not allow a feature. Keeps the route and navigation visible; only the
 * page content is replaced.
 */
export default function LockedFeaturePage({
  title,
  description,
  featureName = "",
  ctaLabel = "Upgrade plan",
  upgradeTo = "/dashboard/subscription",
  /** Shown under the CTA (e.g. platform admin can enable features on the plan). */
  adminNote = "",
}) {
  return (
    <div className="flex min-h-[44vh] w-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--osdoo-shadow-sm)] sm:max-w-lg sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200/90 bg-amber-50/90 text-amber-800">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-8 w-8"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.6}
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>

        <h2 className="mt-5 text-center text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          {title}
        </h2>

        {featureName ? (
          <p className="mt-2 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
            {featureName}
          </p>
        ) : null}

        <p className="mt-3 text-center text-sm leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-6 flex flex-col items-center gap-2 sm:mt-7">
          <Link
            to={upgradeTo}
            className="ui-btn ui-btn--primary w-full max-w-xs justify-center font-bold sm:w-auto"
          >
            {ctaLabel}
          </Link>
          {adminNote ? (
            <p className="max-w-sm text-center text-xs leading-relaxed text-slate-500">
              {adminNote}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
