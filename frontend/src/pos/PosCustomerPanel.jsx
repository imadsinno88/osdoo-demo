/**
 * Customer search + delivery details (when mode is delivery) — kept out of the ticket column.
 */

export default function PosCustomerPanel({
  customerSearch = "",
  onCustomerSearchChange,
  onCustomerSearchSubmit,
  customerSearchLoading = false,
  customerSearchError = "",
  customerResults = [],
  selectedCustomer = null,
  onSelectCustomer,
  onClearSelectedCustomer,
  onClose,
  diningMode = "counter",
  deliveryDetails = {
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    delivery_notes: "",
  },
  onDeliveryDetailChange,
}) {
  const safeResults = Array.isArray(customerResults) ? customerResults : [];
  const isDelivery = diningMode === "delivery";

  return (
    <div className="flex h-full min-h-0 w-full max-w-[min(100%,20rem)] flex-col border-slate-200 bg-white shadow-sm lg:max-w-[18rem] lg:border-r lg:shadow-none">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
          Customers
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
        <p className="text-xs text-slate-500">Search by phone, name, or email.</p>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={customerSearch}
            onChange={(e) => onCustomerSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onCustomerSearchSubmit?.();
              }
            }}
            placeholder="Phone or name…"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
          />
          <button
            type="button"
            disabled={customerSearchLoading}
            onClick={() => onCustomerSearchSubmit?.()}
            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Go
          </button>
        </div>

        {customerSearchError ? (
          <p className="text-xs font-medium text-amber-700">{customerSearchError}</p>
        ) : null}

        {selectedCustomer ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-2 text-xs">
            <p className="font-bold text-emerald-900">Selected for ticket</p>
            <p className="mt-0.5 font-semibold text-emerald-800">{selectedCustomer.name || "—"}</p>
            <p className="text-emerald-700">{selectedCustomer.phone || "—"}</p>
            <button
              type="button"
              onClick={() => onClearSelectedCustomer?.()}
              className="mt-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800 underline"
            >
              Clear selection
            </button>
          </div>
        ) : null}

        {!selectedCustomer && safeResults.length > 0 ? (
          <ul className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
            {safeResults.slice(0, 8).map((customer) => (
              <li key={customer.id}>
                <button
                  type="button"
                  onClick={() => onSelectCustomer?.(customer)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-xs transition hover:border-[color:var(--color-primary)]/30 hover:bg-red-50"
                >
                  <p className="font-bold text-slate-900">{customer.name || "Customer"}</p>
                  <p className="text-slate-600">{customer.phone || "—"}</p>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {isDelivery ? (
          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Delivery contact
            </p>
            <input
              type="text"
              value={deliveryDetails.customer_name || ""}
              onChange={(e) => onDeliveryDetailChange?.("customer_name", e.target.value)}
              placeholder="Name"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            />
            <input
              type="text"
              value={deliveryDetails.customer_phone || ""}
              onChange={(e) => onDeliveryDetailChange?.("customer_phone", e.target.value)}
              placeholder="Phone"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            />
            <textarea
              rows={2}
              value={deliveryDetails.customer_address || ""}
              onChange={(e) => onDeliveryDetailChange?.("customer_address", e.target.value)}
              placeholder="Address"
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            />
            <textarea
              rows={2}
              value={deliveryDetails.delivery_notes || ""}
              onChange={(e) => onDeliveryDetailChange?.("delivery_notes", e.target.value)}
              placeholder="Delivery notes"
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

