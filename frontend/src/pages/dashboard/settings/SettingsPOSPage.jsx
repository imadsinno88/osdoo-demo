import { useCallback, useEffect, useState } from "react";
import { getSettings, updateSettings } from "../../../services/settingsService";

/**
 * Settings — POS (receipt & print preferences).
 *
 * Real settings page that controls purely display-time POS behaviour:
 *
 *   - receipt_width       "58" | "80"  (thermal paper size preference)
 *   - show_receipt_logo   boolean      (show restaurant logo on receipt)
 *   - auto_print_receipt  boolean      (open print dialog automatically
 *                                      after a POS order succeeds)
 *
 * Implementation notes (SAFE + ADDITIVE):
 *   - Reuses the existing `/settings` endpoint via `updateSettings`.
 *   - No new API, no new service, no new table for the POS form itself.
 *   - Loads the FULL settings snapshot, edits only the POS subset, and
 *     re-posts the snapshot with the new values merged — identical in
 *     shape to what the legacy SettingsPage and Currency page already
 *     post. Backend preserves values for any missing key.
 *   - Saving here never resets unrelated settings (identity, colors,
 *     delivery, payments, currency).
 *
 * This page deliberately does not implement printer device integration,
 * ESC/POS, multiple printers, or terminal pairing.
 */

const WIDTH_OPTIONS = [
  { value: "80", label: "80mm (standard)" },
  { value: "58", label: "58mm (compact)" },
];

function FieldLabel({ children, required }) {
  return (
    <label className="mb-2 block text-sm font-bold text-slate-800">
      {children}
      {required ? <span className="ml-1 text-rose-500">*</span> : null}
    </label>
  );
}

function ToggleRow({ title, description, checked, onChange, disabled }) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/30"
      />
      <span>
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="mt-1 block text-xs text-slate-500">{description}</span>
      </span>
    </label>
  );
}

function normalizeReceiptWidth(value) {
  return String(value ?? "80") === "58" ? "58" : "80";
}

export default function SettingsPOSPage() {
  const [snapshot, setSnapshot] = useState(null);
  const [receiptWidth, setReceiptWidth] = useState("80");
  const [showReceiptLogo, setShowReceiptLogo] = useState(true);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getSettings();
        if (cancelled) return;

        setSnapshot(data || {});
        setReceiptWidth(normalizeReceiptWidth(data?.receipt_width));
        setShowReceiptLogo(
          data?.show_receipt_logo === undefined
            ? true
            : Boolean(data.show_receipt_logo)
        );
        setAutoPrintReceipt(Boolean(data?.auto_print_receipt));
      } catch (err) {
        if (cancelled) return;
        const message =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load POS settings.";
        setLoadError(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleWidthChange = useCallback((value) => {
    setReceiptWidth(normalizeReceiptWidth(value));
    setSaveMessage(null);
  }, []);

  const handleSave = useCallback(async () => {
    if (saving || !snapshot) return;

    const payload = {
      ...snapshot,
      receipt_width: normalizeReceiptWidth(receiptWidth),
      show_receipt_logo: Boolean(showReceiptLogo),
      auto_print_receipt: Boolean(autoPrintReceipt),
    };

    setSaving(true);
    setSaveMessage(null);

    try {
      const result = await updateSettings(payload);
      const mergedSnapshot = {
        ...snapshot,
        ...(result || {}),
        receipt_width: normalizeReceiptWidth(
          result?.receipt_width ?? payload.receipt_width
        ),
        show_receipt_logo:
          result?.show_receipt_logo !== undefined
            ? Boolean(result.show_receipt_logo)
            : payload.show_receipt_logo,
        auto_print_receipt:
          result?.auto_print_receipt !== undefined
            ? Boolean(result.auto_print_receipt)
            : payload.auto_print_receipt,
      };

      setSnapshot(mergedSnapshot);
      setSaveMessage({
        type: "success",
        text: "POS settings saved successfully.",
      });
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        (err?.response?.data?.errors
          ? Object.values(err.response.data.errors).flat().join(" ")
          : null);
      setSaveMessage({
        type: "error",
        text:
          serverMessage ||
          err?.message ||
          "Failed to save POS settings. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    snapshot,
    receiptWidth,
    showReceiptLogo,
    autoPrintReceipt,
  ]);

  const disableSave = loading || saving || Boolean(loadError);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Settings
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">POS</h1>
            <p className="mt-2 text-sm text-slate-500">
              Configure how POS receipts look and behave after an order is
              successfully charged. Existing orders, payments, and menu logic
              are untouched.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Receipt &amp; Print
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Controls the POS receipt modal. Cashiers can still override the
              paper width per print from inside the modal.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm font-semibold text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-red-600" />
            Loading current settings...
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {loadError}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <FieldLabel required>Receipt Width</FieldLabel>
              <select
                value={receiptWidth}
                onChange={(e) => handleWidthChange(e.target.value)}
                disabled={saving}
                className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm transition focus:border-[var(--color-primary)] focus:outline-none focus:ring-4 focus:ring-[color:var(--color-primary)]/15 disabled:opacity-60"
              >
                {WIDTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Default paper size used when the receipt modal opens. Most
                thermal printers use 80mm.
              </p>
            </div>

            <div className="md:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToggleRow
                title="Show Logo on Receipt"
                description="When enabled, the restaurant logo is printed at the top of every POS receipt. Falls back to the restaurant name if no logo exists."
                checked={showReceiptLogo}
                onChange={(value) => {
                  setShowReceiptLogo(value);
                  setSaveMessage(null);
                }}
                disabled={saving}
              />
              <ToggleRow
                title="Auto Print Receipt"
                description="Automatically opens the print dialog after a successful POS order. The manual Print button inside the receipt remains available."
                checked={autoPrintReceipt}
                onChange={(value) => {
                  setAutoPrintReceipt(value);
                  setSaveMessage(null);
                }}
                disabled={saving}
              />
            </div>
          </div>
        )}

        {saveMessage ? (
          <div
            role="status"
            className={
              saveMessage.type === "success"
                ? "mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
                : "mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            }
          >
            {saveMessage.text}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={disableSave}
            aria-busy={saving ? "true" : "false"}
            className="ui-btn ui-btn--primary font-bold disabled:cursor-not-allowed"
          >
            {saving ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : null}
            <span>{saving ? "Saving..." : "Save POS Settings"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}


