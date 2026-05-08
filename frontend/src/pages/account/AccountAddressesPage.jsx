import { useEffect, useMemo, useState } from "react";
import {
  createAddress,
  deleteAddress,
  getAccountAddresses,
  updateAddress,
} from "../../services/accountService";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import CustomerAddressForm from "../../components/delivery/CustomerAddressForm";
import { getPublicPlatformSettings } from "../../services/platformSettingsService";
import {
  mapSavedAddressToDeliveryLocation,
  normalizeDeliveryLocation,
  getDeliveryAddressDisplay,
} from "../../utils/deliveryLocationStorage";
import { resolveMapPickerPolicy } from "../../utils/mapPolicy";
import { useDeliveryLocation } from "../../context/DeliveryLocationContext";

function formatLabelDisplay(label) {
  const raw = String(label || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === "home" || lower === "work") {
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }
  return raw;
}

export default function AccountAddressesPage() {
  const { deliveryLocation, setDeliveryLocation } = useDeliveryLocation();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [platformSettings, setPlatformSettings] = useState(null);
  const [editingAddressId, setEditingAddressId] = useState(null);

  const [formDraft, setFormDraft] = useState(() =>
    normalizeDeliveryLocation({
      label: "Home",
      source: "manual_address",
      address_line: "",
      city: "",
      building: "",
      floor: "",
      delivery_note: "",
      receiver_name: "",
      receiver_phone: "",
      lat: null,
      lng: null,
    })
  );

  async function load() {
    try {
      setError("");
      const data = await getAccountAddresses();
      setAddresses(Array.isArray(data?.addresses) ? data.addresses : []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not load addresses."
      );
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      await Promise.all([
        load(),
        getPublicPlatformSettings()
          .then((settings) => {
            if (!cancelled) setPlatformSettings(settings || null);
          })
          .catch(() => {}),
      ]);
      if (!cancelled) setLoading(false);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSaveAddress(nextDraft) {
    const normalized = normalizeDeliveryLocation(nextDraft);
    const addressLine = String(normalized?.address_line || "").trim();
    const receiverPhone = String(normalized?.receiver_phone || "").trim();

    if (!addressLine) {
      setError("Address line is required.");
      return;
    }
    if (!receiverPhone) {
      setError("Receiver phone is required for delivery contact.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      const payload = {
        label: String(normalized?.label || "").trim() || null,
        address_line: addressLine,
        phone_number: receiverPhone,
        city: String(normalized?.city || "").trim() || null,
        building: String(normalized?.building || "").trim() || null,
        floor: String(normalized?.floor || "").trim() || null,
        note: String(normalized?.delivery_note || "").trim() || null,
      };
      if (Number.isFinite(Number(normalized?.lat))) {
        payload.lat = Number(normalized.lat);
      }
      if (Number.isFinite(Number(normalized?.lng))) {
        payload.lng = Number(normalized.lng);
      }

      if (editingAddressId != null) {
        await updateAddress(editingAddressId, payload);
      } else {
        await createAddress(payload);
      }
      setFormDraft(
        normalizeDeliveryLocation({
          label: normalized?.label || "Home",
          source: "manual_address",
          address_line: "",
          city: "",
          building: "",
          floor: "",
          delivery_note: "",
          receiver_name: "",
          receiver_phone: "",
          lat: null,
          lng: null,
        })
      );
      setEditingAddressId(null);
      await load();
    } catch (err) {
      const status = Number(err?.response?.status || 0);
      if (editingAddressId != null && (status === 404 || status === 405)) {
        setError(
          "Address editing is not available yet on this server. You can add a new address, or delete and recreate this one."
        );
        return;
      }
      setError(
        err?.response?.data?.message ||
          (typeof err?.response?.data === "object" &&
            Object.values(err.response.data.errors || {})
              .flat()
              .join(" ")) ||
          err?.message ||
          "Could not save address."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      setDeletingId(id);
      setError("");
      await deleteAddress(id);
      await load();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not delete address."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const mapPolicy = useMemo(
    () =>
      resolveMapPickerPolicy({
        platformSettings,
        accountMode: true,
      }),
    [platformSettings]
  );

  function handleStartAdd() {
    setEditingAddressId(null);
    setError("");
    setFormDraft(
      normalizeDeliveryLocation({
        label: "Home",
        source: "manual_address",
        address_line: "",
        city: "",
        building: "",
        floor: "",
        delivery_note: "",
        receiver_name: "",
        receiver_phone: "",
        lat: null,
        lng: null,
      })
    );
  }

  function handleStartEdit(address) {
    const mapped = mapSavedAddressToDeliveryLocation(address);
    if (!mapped) return;
    setEditingAddressId(address?.id ?? null);
    setError("");
    setFormDraft(mapped);
  }

  function handleUseAddress(address) {
    const mapped = mapSavedAddressToDeliveryLocation(address);
    if (!mapped) return;
    setDeliveryLocation(mapped);
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-7 w-44 rounded-lg bg-slate-100" />
        <div className="h-28 rounded-2xl bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-4">
      <ConfirmDialog
        open={deleteTargetId !== null}
        title="Remove saved address"
        message="Remove this saved address?"
        confirmLabel="Remove"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId == null) return;
          await handleDelete(deleteTargetId);
          setDeleteTargetId(null);
        }}
      />

      <header className="border-b border-slate-100 pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Account
        </p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
          Addresses
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Saved delivery addresses for checkout when the restaurant supports
          delivery.
        </p>
      </header>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">Saved addresses</h3>
            <p className="mt-1 text-xs text-slate-500">
              Labels like Home or Work appear on your cards for quick recognition.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartAdd}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300"
          >
            Add new address
          </button>
        </div>

        <ul className="mt-4 space-y-3">
          {addresses.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-5 py-12 text-center">
              <p className="font-semibold text-slate-800">No saved addresses</p>
              <p className="mt-2 text-sm text-slate-500">
                Add one below — it will be available when you check out with
                delivery.
              </p>
            </li>
          ) : (
            addresses.map((a) => {
              const label = formatLabelDisplay(a.label);
              const mapped = mapSavedAddressToDeliveryLocation(a);
              const isCurrentAddress =
                Number(mapped?.address_id || 0) > 0 &&
                Number(deliveryLocation?.address_id || 0) > 0 &&
                Number(mapped.address_id) === Number(deliveryLocation.address_id);
              return (
                <li
                  key={a.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:flex-row sm:items-start sm:justify-between sm:p-6"
                >
                  <div className="min-w-0 flex-1">
                    {label ? (
                      <span className="inline-flex rounded-full border border-red-100 bg-red-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-red-700">
                        {label}
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Saved
                      </span>
                    )}
                    <p className="mt-3 text-sm font-bold leading-snug text-slate-900">
                      {getDeliveryAddressDisplay(mapped)}
                    </p>
                    {(mapped?.city || mapped?.building || mapped?.floor) ? (
                      <p className="mt-1 text-xs text-slate-600">
                        {[mapped?.city, mapped?.building, mapped?.floor]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {(mapped?.receiver_name || mapped?.receiver_phone || a.phone_number) ? (
                      <p className="mt-2 text-xs font-semibold text-slate-700">
                        {[mapped?.receiver_name, mapped?.receiver_phone || a.phone_number]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {a.note ? (
                      <p className="mt-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-500">Note: </span>
                        {a.note}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
                    <button
                      type="button"
                      onClick={() => handleUseAddress(a)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold shadow-sm transition ${
                        isCurrentAddress
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-emerald-700"
                      }`}
                    >
                      {isCurrentAddress ? "Selected" : "Use this address"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(a)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === a.id}
                      onClick={() => setDeleteTargetId(a.id)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-red-200 hover:text-[var(--color-secondary)] disabled:opacity-50"
                    >
                      {deletingId === a.id ? "Removing..." : "Delete"}
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-5 sm:p-6">
        <h3 className="text-sm font-black text-slate-900">
          {editingAddressId != null ? "Edit address" : "Add an address"}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {editingAddressId != null
            ? "Update the saved address details below."
            : "Use labels such as Home or Work to find them faster at checkout."}
        </p>

        <div className="mt-4">
          <CustomerAddressForm
            value={formDraft}
            onChange={setFormDraft}
            onConfirm={handleSaveAddress}
            confirmLabel={editingAddressId != null ? "Save changes" : "Save address"}
            confirmBusy={saving}
            confirmDisabled={saving}
            requireReceiverPhone
            stickyConfirm={false}
            mapEnabled={mapPolicy.enabled}
            mapApiKey={mapPolicy.apiKey}
            error=""
          />
        </div>
      </section>
    </div>
  );
}

