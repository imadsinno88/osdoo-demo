import { usePlatformBranding } from "../hooks/usePlatformBranding";

export default function PosHeader({
  businessName,
  cashierName,
  submitting = false,
}) {
  const { platformName, primaryColor } = usePlatformBranding();

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className="text-[10px] font-bold uppercase tracking-[0.14em] sm:text-[11px]"
            style={{ color: primaryColor }}
          >
            {platformName} POS
          </p>
          <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
            {businessName || "Business"} POS
          </h1>
          <p className="truncate text-[11px] text-slate-500 sm:text-xs">
            {cashierName ? `Cashier: ${cashierName}` : "Counter sales mode"}
          </p>
        </div>

        {submitting ? (
          <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 sm:text-xs sm:tracking-[0.1em]">
            Saving…
          </div>
        ) : null}
      </div>
    </header>
  );
}

