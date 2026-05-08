/**
 * Saved delivery address selector for authenticated customers (role=customer).
 * Guests never render this component.
 */

export function formatSavedAddressSummary(addr) {
  if (!addr) return "";
  const parts = [
    addr.label ? String(addr.label) : null,
    addr.address_line,
    addr.city,
    [addr.building, addr.floor].filter(Boolean).join(" · ") || null,
    addr.phone_number ? String(addr.phone_number).trim() : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

export default function SavedDeliveryAddressPicker({
  addresses,
  mode,
  selectedId,
  disabled,
  onSelectSaved,
  onChooseManual,
}) {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Saved addresses
      </p>
      <ul className="space-y-2">
        {addresses.map((addr) => {
          const active = mode === "saved" && selectedId === addr.id;
          return (
            <li key={addr.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelectSaved(addr)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-red-500 bg-red-50 shadow-sm ring-1 ring-red-100"
                    : "border-slate-200 bg-white hover:border-slate-300"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {addr.label ? (
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-primary)]">
                    {addr.label}
                  </p>
                ) : null}
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {addr.address_line}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {[
                    addr.city,
                    addr.building,
                    addr.floor,
                    addr.phone_number ? String(addr.phone_number).trim() : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || null}
                </p>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={disabled}
        onClick={onChooseManual}
        className={`text-sm font-bold ${
          mode === "manual"
            ? "text-[var(--color-primary)]"
            : "text-slate-600 underline-offset-2 hover:text-[var(--color-primary)] hover:underline"
        }`}
      >
        Type a different address
      </button>
    </div>
  );
}

