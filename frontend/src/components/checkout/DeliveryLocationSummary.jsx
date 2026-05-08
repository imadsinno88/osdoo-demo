import { useMemo } from "react";
import { getDeliveryLocationContext } from "../../utils/checkoutDeliverySource";

/**
 * Light checkout summary: which location source is active.
 * Coordinates are not shown to the customer (display-only; no effect on orders).
 */
export default function DeliveryLocationSummary({
  deliveryAddressMode,
  selectedSavedAddressId,
  savedAddresses,
  deliveryCoords,
  customerAddressText,
}) {
  const summary = useMemo(
    () =>
      getDeliveryLocationContext({
        deliveryAddressMode,
        selectedSavedAddressId,
        savedAddresses,
        deliveryCoords,
        customerAddressText,
      }),
    [
      deliveryAddressMode,
      selectedSavedAddressId,
      savedAddresses,
      deliveryCoords,
      customerAddressText,
    ]
  );

  if (!summary) return null;

  return (
    <div
      className="mt-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-[11px] leading-snug text-slate-600"
      role="status"
    >
      <p className="font-bold text-slate-800">{summary.sourceLabel}</p>
      {summary.sourceDetail ? (
        <p className="mt-0.5 line-clamp-3 text-slate-600">{summary.sourceDetail}</p>
      ) : null}
    </div>
  );
}
