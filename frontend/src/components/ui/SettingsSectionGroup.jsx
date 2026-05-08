/**
 * Groups settings accordion sections with a consistent label + vertical rhythm.
 * Stabilization: structure only — does not own form state.
 */
export function SettingsSectionGroup({ label, description, children }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-2 border-b border-slate-100 pb-1.5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          {label}
        </h2>
        {description ? (
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
            {description}
          </p>
        ) : null}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}
