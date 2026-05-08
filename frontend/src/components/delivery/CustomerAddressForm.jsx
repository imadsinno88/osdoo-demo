import { useMemo, useState } from "react";
import MapPicker from "./MapPicker";
import {
  getGeolocationErrorMessage,
  requestCurrentPosition,
} from "../../utils/browserGeolocation";
import {
  buildDeliveryAddressLine,
  normalizeDeliveryLocation,
} from "../../utils/deliveryLocationStorage";

const LABEL_OPTIONS = ["Home", "Work", "Other"];

function withFallbackDraft(value) {
  const normalized = normalizeDeliveryLocation(value) || {};
  return {
    ...normalized,
    label: normalized.label || "Home",
    address_line: normalized.address_line || "",
    city: normalized.city || "",
    building: normalized.building || "",
    floor: normalized.floor || "",
    delivery_note: normalized.delivery_note || "",
    receiver_name: normalized.receiver_name || "",
    receiver_phone: normalized.receiver_phone || "",
    lat: normalized.lat ?? null,
    lng: normalized.lng ?? null,
    source: normalized.source || "manual_address",
  };
}

export default function CustomerAddressForm({
  value,
  onChange,
  onConfirm,
  confirmLabel = "Confirm address",
  confirmDisabled = false,
  confirmBusy = false,
  error = "",
  mapEnabled = false,
  mapApiKey = "",
  mapFallbackCenter = null,
  requireReceiverPhone = false,
  stickyConfirm = true,
}) {
  const [geoStatus, setGeoStatus] = useState("idle");
  const [geoMessage, setGeoMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const draft = useMemo(() => withFallbackDraft(value), [value]);

  function update(patch) {
    setLocalError("");
    onChange?.({
      ...draft,
      ...patch,
    });
  }

  async function handleCurrentLocation() {
    setGeoStatus("loading");
    setGeoMessage("");
    setLocalError("");
    try {
      const pos = await requestCurrentPosition();
      const lat = Number(pos?.coords?.latitude);
      const lng = Number(pos?.coords?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error("Unable to detect current location.");
      }

      update({
        source: "current_location",
        label: draft.label || "Current location",
        lat,
        lng,
      });
      setGeoStatus("success");
      setGeoMessage("Current location selected.");
    } catch (err) {
      setGeoStatus("error");
      setGeoMessage(getGeolocationErrorMessage(err));
    }
  }

  const summaryLine = buildDeliveryAddressLine(draft);
  const hasAddress = Boolean(summaryLine);
  const hasCoordinates =
    Number.isFinite(Number(draft.lat)) && Number.isFinite(Number(draft.lng));
  const canConfirm = hasAddress || hasCoordinates;

  function handleConfirm() {
    if (!canConfirm) {
      setLocalError("Please provide a delivery address.");
      return;
    }
    if (requireReceiverPhone && !String(draft.receiver_phone || "").trim()) {
      setLocalError("Receiver phone number is required for delivery.");
      return;
    }
    onConfirm?.(draft);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
            Delivery location
          </p>
          <button
            type="button"
            onClick={handleCurrentLocation}
            disabled={geoStatus === "loading"}
            className="customer-btn customer-btn--secondary min-h-[2.35rem] px-3 py-1.5 text-xs font-bold"
          >
            {geoStatus === "loading" ? "Locating..." : "Use current location"}
          </button>
        </div>

        {Boolean(mapEnabled && String(mapApiKey || "").trim()) ? (
          <MapPicker
            enabled={mapEnabled}
            apiKey={mapApiKey}
            showCurrentLocationButton={false}
            fallbackCenter={mapFallbackCenter}
            value={{
              lat: draft.lat,
              lng: draft.lng,
              address: draft.address,
            }}
            onChange={(pin) => {
              update({
                source: "manual_pin",
                lat: Number.isFinite(Number(pin?.lat)) ? Number(pin.lat) : draft.lat,
                lng: Number.isFinite(Number(pin?.lng)) ? Number(pin.lng) : draft.lng,
                address: String(pin?.address || "").trim() || draft.address || "",
              });
            }}
          />
        ) : null}

        {geoMessage ? (
          <p
            className={`mt-2 text-xs font-semibold ${
              geoStatus === "error" ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {geoMessage}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {LABEL_OPTIONS.map((name) => {
          const active = String(draft.label || "").toLowerCase() === name.toLowerCase();
          return (
            <button
              key={name}
              type="button"
              onClick={() => update({ label: name })}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          value={draft.address_line}
          onChange={(event) => update({ address_line: event.target.value, street: event.target.value })}
          placeholder="Address line"
          className="customer-input"
        />
        <input
          value={draft.city}
          onChange={(event) => update({ city: event.target.value })}
          placeholder="City"
          className="customer-input"
        />
        <input
          value={draft.building}
          onChange={(event) => update({ building: event.target.value })}
          placeholder="Building"
          className="customer-input"
        />
        <input
          value={draft.floor}
          onChange={(event) => update({ floor: event.target.value, apartment: event.target.value })}
          placeholder="Floor / apartment"
          className="customer-input"
        />
      </div>

      <textarea
        value={draft.delivery_note}
        onChange={(event) => update({ delivery_note: event.target.value, instructions: event.target.value })}
        placeholder="Driver instructions"
        rows={2}
        className="customer-input min-h-[84px] resize-y"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          value={draft.receiver_name}
          onChange={(event) => update({ receiver_name: event.target.value })}
          placeholder="Receiver name"
          className="customer-input"
        />
        <input
          value={draft.receiver_phone}
          onChange={(event) => update({ receiver_phone: event.target.value })}
          placeholder="Receiver phone"
          className="customer-input"
        />
      </div>

      {error || localError ? (
        <p className="text-xs font-semibold text-rose-600">{error || localError}</p>
      ) : null}

      <div
        className={
          stickyConfirm
            ? "sticky bottom-0 border-t border-slate-200 bg-white/95 pb-[calc(0.8rem+env(safe-area-inset-bottom))] pt-3"
            : ""
        }
      >
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirmDisabled || confirmBusy || !canConfirm}
          className="customer-btn customer-btn--primary w-full min-h-[2.875rem]"
        >
          {confirmBusy ? "Saving..." : confirmLabel}
        </button>
      </div>
    </div>
  );
}
