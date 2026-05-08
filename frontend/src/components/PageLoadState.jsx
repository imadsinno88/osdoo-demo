/**
 * Light-weight, design-neutral panels for first-load and fatal fetch errors.
 */
export function PageLoadingPanel({ title = "Loading", message = "Please wait…" }) {
  return (
    <div
      className="rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm sm:p-10"
      role="status"
      aria-live="polite"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-[var(--color-primary)] shadow-sm">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[var(--color-primary)]" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-900 sm:text-2xl">{title}</h2>
      <p className="mt-3 text-sm text-slate-500">{message}</p>
    </div>
  );
}

export function PageErrorPanel({
  title = "Unable to load data",
  message = "",
  onRetry,
  retryLabel = "Try again",
}) {
  return (
    <div
      className="rounded-2xl border border-red-200 bg-red-50 p-6 shadow-sm sm:p-8"
      role="alert"
    >
      <h2 className="text-lg font-bold text-red-900">{title}</h2>
      {message ? (
        <p className="mt-2 text-sm leading-relaxed text-red-800">{message}</p>
      ) : null}
      {onRetry ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-800 shadow-sm transition hover:bg-red-100"
          >
            {retryLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function PageRefreshErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 self-start rounded-lg px-2 py-1 text-xs font-bold text-amber-800 underline sm:self-auto"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
