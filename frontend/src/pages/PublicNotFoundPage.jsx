import { Link } from "react-router-dom";

/**
 * Shown for unknown top-level public paths (catch-all) so users are not
 * silently redirected to home. Does not apply to app routes that match
 * first (e.g. /about, /discover, /menu/:slug).
 */
export default function PublicNotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
        We could not find that page. The link may be wrong, or the page may have
        been moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)]"
        >
          Go home
        </Link>
        <Link
          to="/discover"
          className="inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 shadow-sm transition hover:bg-slate-50"
        >
          Discover
        </Link>
      </div>
    </div>
  );
}
