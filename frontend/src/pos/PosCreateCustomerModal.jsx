import { useState } from "react";
import { createPosCustomer } from "../services/posService";

export default function PosCreateCustomerModal({ open, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function reset() {
    setName("");
    setPhone("");
    setAddress("");
    setDeliveryNotes("");
    setError("");
  }

  function handleClose() {
    reset();
    onClose?.();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const trimmedName = String(name || "").trim();
    const trimmedPhone = String(phone || "").trim();
    const trimmedAddress = String(address || "").trim();
    const trimmedNotes = String(deliveryNotes || "").trim();

    if (!trimmedName) {
      setError("Customer name is required.");
      return;
    }
    if (!trimmedPhone) {
      setError("Customer phone is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await createPosCustomer({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress || undefined,
        notes: trimmedNotes || undefined,
      });
      const customer = response?.customer || null;
      if (!customer?.id) {
        throw new Error("Customer was not created. Please try again.");
      }
      onCreated?.(customer, {
        delivery_notes: trimmedNotes || "",
      });
      handleClose();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (err?.response?.data?.errors
          ? Object.values(err.response.data.errors).flat().join(" ")
          : null) ||
        err?.message ||
        "Failed to create customer.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-3 sm:items-center"
      role="presentation"
      onClick={handleClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-create-customer-title"
      >
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 id="pos-create-customer-title" className="text-lg font-extrabold text-slate-900">
            New customer
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">Attach to the current ticket after save.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 px-4 py-3">
          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </div>
          ) : null}

          <div>
            <label className="text-xs font-bold text-slate-600">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)] focus:bg-white"
              autoComplete="name"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)] focus:bg-white"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Address</label>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={2}
              className="mt-1 w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)] focus:bg-white"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Delivery Notes (optional)</label>
            <textarea
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              rows={2}
              className="mt-1 w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--color-secondary)] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save & attach"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

