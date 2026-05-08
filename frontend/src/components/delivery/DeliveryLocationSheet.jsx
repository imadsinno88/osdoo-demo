import { useEffect, useMemo, useState } from "react";
import { useDeliveryLocation } from "../../context/DeliveryLocationContext";
import CustomerAddressForm from "./CustomerAddressForm";
import {
  mapSavedAddressToDeliveryLocation,
  normalizeDeliveryLocation,
  getDeliveryAddressDisplay,
} from "../../utils/deliveryLocationStorage";

export default function DeliveryLocationSheet({
  isOpen,
  onClose,
  savedAddresses = [],
  requireReceiverPhone = false,
  mapPickerEnabled = false,
  googleMapsApiKey = "",
  mapFallbackCenter = null,
  mapConfigured = false,
  onSaved,
}) {
  const { deliveryLocation, setDeliveryLocation } = useDeliveryLocation();
  const [draft, setDraft] = useState(() => normalizeDeliveryLocation(deliveryLocation));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setDraft(normalizeDeliveryLocation(deliveryLocation));
    setError("");
  }, [isOpen, deliveryLocation]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const savedRows = useMemo(
    () => (Array.isArray(savedAddresses) ? savedAddresses : []),
    [savedAddresses]
  );

  function handleSelectSavedAddress(address) {
    const next = mapSavedAddressToDeliveryLocation(address, draft);
    setDraft(next);
    setError("");
  }

  function handleConfirm(nextDraft) {
    const normalized = normalizeDeliveryLocation(nextDraft);
    if (!normalized) {
      setError("Please provide a valid delivery location.");
      return;
    }
    setDeliveryLocation(normalized);
    onSaved?.(normalized);
    onClose?.();
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/55"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="absolute inset-x-0 bottom-0 max-h-[92vh] overflow-hidden rounded-t-3xl bg-white shadow-[0_-24px_60px_rgba(15,23,42,0.28)] md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[88vh] md:w-[680px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Where should we deliver to?
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose where your order should be delivered.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="customer-btn customer-btn--secondary h-9 w-9 p-0 text-base font-black text-slate-600"
            aria-label="Close delivery location"
          >
            ×
          </button>
        </div>

        <div className="max-h-[calc(92vh-84px)] space-y-5 overflow-y-auto px-5 py-4 md:max-h-[calc(88vh-84px)]">
          {savedRows.length > 0 ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                Saved addresses
              </p>
              <div className="mt-2 space-y-2">
                {savedRows.map((address, index) => (
                  <button
                    key={String(address?.id || `saved-address-${index + 1}`)}
                    type="button"
                    onClick={() => handleSelectSavedAddress(address)}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-slate-300"
                  >
                    <p className="text-sm font-bold text-slate-900">
                      {String(address?.label || "Saved address").trim() || "Saved address"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {getDeliveryAddressDisplay(
                        mapSavedAddressToDeliveryLocation(address, draft)
                      )}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <CustomerAddressForm
            value={draft}
            onChange={setDraft}
            onConfirm={handleConfirm}
            confirmLabel="Confirm delivery address"
            requireReceiverPhone={requireReceiverPhone}
            mapEnabled={Boolean(mapPickerEnabled || mapConfigured)}
            mapApiKey={googleMapsApiKey}
            mapFallbackCenter={mapFallbackCenter}
            error={error}
          />
        </div>
      </div>
    </div>
  );
}
