import { useCallback, useEffect, useState } from "react";
import { usePosSettings, usePosSettingsUpdate } from "../context/PosSettingsContext";
import { saveSettings } from "../services/settingsService";

function normalizeWidth(v) {
  return String(v || "80") === "58" ? "58" : "80";
}

function ReadonlyBlock({ settings }) {
  const s = settings && typeof settings === "object" ? settings : null;
  const w = s?.receipt_width != null && String(s.receipt_width).trim() !== "" ? String(s.receipt_width).trim() : null;
  return (
    <>
      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
        Change from <span className="font-semibold">Dashboard → Settings → POS / Receipt</span>.
      </p>
      {!s ? (
        <p className="mt-4 text-sm text-slate-600">Settings could not be loaded.</p>
      ) : (
        <dl className="mt-4 space-y-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-sm">
          {w ? (
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Receipt width</dt>
              <dd className="font-mono font-semibold">{w} mm</dd>
            </div>
          ) : null}
          {s?.show_receipt_logo !== undefined ? (
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Show logo on receipt</dt>
              <dd>{s.show_receipt_logo ? "Yes" : "No"}</dd>
            </div>
          ) : null}
          {s?.auto_print_receipt !== undefined ? (
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Auto print receipt</dt>
              <dd>{s.auto_print_receipt ? "On" : "Off"}</dd>
            </div>
          ) : null}
        </dl>
      )}
    </>
  );
}

export default function PosSettingsWorkspace() {
  const settings = usePosSettings();
  const updateContext = usePosSettingsUpdate();
  const canSave = typeof updateContext === "function";

  const [receiptWidth, setReceiptWidth] = useState("80");
  const [showLogo, setShowLogo] = useState(true);
  const [autoPrint, setAutoPrint] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveOk, setSaveOk] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setReceiptWidth(normalizeWidth(settings.receipt_width));
    setShowLogo(settings.show_receipt_logo !== false);
    setAutoPrint(Boolean(settings.auto_print_receipt));
  }, [settings]);

  const handleSave = useCallback(async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError("");
    setSaveOk(false);
    try {
      const result = await saveSettings({
        receipt_width: receiptWidth,
        show_receipt_logo: showLogo,
        auto_print_receipt: autoPrint,
      });
      const merged = result && typeof result === "object" ? { ...settings, ...result } : { ...settings };
      updateContext(merged);
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 2500);
    } catch (err) {
      setSaveError(
        err?.response?.data?.message || err?.message || "Could not save settings."
      );
    } finally {
      setSaving(false);
    }
  }, [canSave, updateContext, settings, receiptWidth, showLogo, autoPrint]);

  if (!canSave) {
    return (
      <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">POS &amp; receipt</p>
        <h2 className="mt-1 text-lg font-extrabold text-slate-900">Settings</h2>
        <ReadonlyBlock settings={settings} />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">POS &amp; receipt</p>
      <h2 className="mt-1 text-lg font-extrabold text-slate-900">Settings</h2>
      <p className="mt-1 text-sm text-slate-500">Saved to your restaurant via the same API as Dashboard settings.</p>

      {saveOk ? (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Saved.
        </p>
      ) : null}
      {saveError ? (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}

      <div className="mt-4 space-y-4 rounded-lg border border-slate-100 bg-slate-50/80 p-3">
        <div>
          <label className="text-xs font-bold text-slate-600">Receipt width (mm)</label>
          <div className="mt-1 flex gap-2">
            {["58", "80"].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setReceiptWidth(w)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-bold ${
                  receiptWidth === w
                    ? "border-red-500 bg-red-50 text-red-800"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {w}mm
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300"
            checked={showLogo}
            onChange={(e) => setShowLogo(e.target.checked)}
          />
          <span className="font-semibold text-slate-800">Show logo on receipt</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300"
            checked={autoPrint}
            onChange={(e) => setAutoPrint(e.target.checked)}
          />
          <span className="font-semibold text-slate-800">Auto print receipt when payment completes</span>
        </label>

        <p className="text-xs text-slate-500">
          Default dining mode is chosen per ticket (Counter / Dine-in / Pickup / Delivery), not here.
        </p>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)] disabled:opacity-50 sm:w-auto"
        >
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </section>
  );
}

