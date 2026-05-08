import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getSettings, updateSettings } from "../../../services/settingsService";

/**
 * Currency System — Phase C1 (Foundation).
 *
 * Isolated settings sub-page that lets the owner configure base and
 * secondary currencies + an exchange rate. Writes happen through the
 * existing `/settings` endpoint (via `updateSettings`). No new endpoint,
 * no new table, no new service call. The backend is additive: it only
 * touches the new 4 columns and preserves everything else.
 *
 * This page deliberately does NOT render or edit any unrelated setting
 * (identity, colors, delivery, payments). It loads the full settings
 * snapshot, edits only the currency subset, and re-posts the snapshot
 * with the new currency values merged in — identical in shape to what
 * the legacy SettingsPage already posts.
 *
 * No order, menu, POS, or receipt code reads these values in this phase.
 */

const CURRENCY_OPTIONS = [
  { value: "USD", label: "USD — United States Dollar" },
  { value: "LBP", label: "LBP — Lebanese Pound" },
];

const DEFAULT_SECONDARY_FOR = {
  USD: "LBP",
  LBP: "USD",
};

function FieldLabel({ children, required }) {
  return (
    <label className="mb-2 block text-sm font-bold text-slate-800">
      {children}
      {required ? <span className="ml-1 text-rose-500">*</span> : null}
    </label>
  );
}

export default function SettingsCurrencyPage() {
  const [snapshot, setSnapshot] = useState(null);
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [secondaryCurrency, setSecondaryCurrency] = useState("LBP");
  const [showSecondaryCurrency, setShowSecondaryCurrency] = useState(false);
  const [exchangeRate, setExchangeRate] = useState("");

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
        const loadedBase = (data?.base_currency || "USD").toUpperCase();
        const loadedSecondary =
          (data?.secondary_currency || DEFAULT_SECONDARY_FOR[loadedBase] || "LBP").toUpperCase();

        setBaseCurrency(loadedBase);
        setSecondaryCurrency(loadedSecondary);
        setShowSecondaryCurrency(Boolean(data?.show_secondary_currency));
        setExchangeRate(
          data?.exchange_rate !== null && data?.exchange_rate !== undefined
            ? String(data.exchange_rate)
            : ""
        );
      } catch (err) {
        if (cancelled) return;
        const message =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load currency settings.";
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

  const sameCurrency = baseCurrency === secondaryCurrency;
  const rateNumber = Number(exchangeRate);
  const rateInvalid =
    showSecondaryCurrency &&
    (exchangeRate === "" ||
      !Number.isFinite(rateNumber) ||
      rateNumber <= 0);

  const formError = useMemo(() => {
    if (sameCurrency) {
      return "Base and secondary currency must be different.";
    }
    if (rateInvalid) {
      return "Enter a valid exchange rate greater than zero.";
    }
    return null;
  }, [sameCurrency, rateInvalid]);

  const handleBaseChange = useCallback((value) => {
    const next = (value || "USD").toUpperCase();
    setBaseCurrency(next);
    setSecondaryCurrency((prev) =>
      prev === next ? DEFAULT_SECONDARY_FOR[next] || "USD" : prev
    );
    setSaveMessage(null);
  }, []);

  const handleSecondaryChange = useCallback(
    (value) => {
      const next = (value || "").toUpperCase();
      if (next === baseCurrency) {
        setSaveMessage({
          type: "error",
          text: "Base and secondary currency must be different.",
        });
        return;
      }
      setSecondaryCurrency(next);
      setSaveMessage(null);
    },
    [baseCurrency]
  );

  const handleToggleSecondary = useCallback(
    (checked) => {
      setShowSecondaryCurrency(checked);
      if (checked && baseCurrency === secondaryCurrency) {
        setSecondaryCurrency(DEFAULT_SECONDARY_FOR[baseCurrency] || "LBP");
      }
      setSaveMessage(null);
    },
    [baseCurrency, secondaryCurrency]
  );

  const handleRateChange = useCallback((raw) => {
    const cleaned = String(raw ?? "")
      .replace(/,/g, ".")
      .replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    const normalized =
      parts.length <= 1
        ? parts[0]
        : `${parts[0]}.${parts.slice(1).join("").slice(0, 4)}`;
    setExchangeRate(normalized);
    setSaveMessage(null);
  }, []);

  const handleSave = useCallback(async () => {
    if (saving || !snapshot) return;
    if (formError) {
      setSaveMessage({ type: "error", text: formError });
      return;
    }

    const payload = {
      ...snapshot,
      base_currency: baseCurrency,
      secondary_currency: secondaryCurrency,
      show_secondary_currency: showSecondaryCurrency,
      exchange_rate:
        showSecondaryCurrency && exchangeRate !== ""
          ? Number(Number(exchangeRate).toFixed(4))
          : null,
    };

    setSaving(true);
    setSaveMessage(null);

    try {
      const result = await updateSettings(payload);
      const mergedSnapshot = {
        ...snapshot,
        ...(result || {}),
        base_currency:
          result?.base_currency ?? payload.base_currency ?? baseCurrency,
        secondary_currency:
          result?.secondary_currency ??
          payload.secondary_currency ??
          secondaryCurrency,
        show_secondary_currency:
          result?.show_secondary_currency ??
          payload.show_secondary_currency ??
          showSecondaryCurrency,
        exchange_rate:
          result?.exchange_rate !== undefined
            ? result.exchange_rate
            : payload.exchange_rate,
      };

      setSnapshot(mergedSnapshot);
      setSaveMessage({
        type: "success",
        text: "Currency settings saved successfully.",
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
          "Failed to save currency settings. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    snapshot,
    formError,
    baseCurrency,
    secondaryCurrency,
    showSecondaryCurrency,
    exchangeRate,
  ]);

  const disableSave =
    loading || saving || Boolean(loadError) || Boolean(formError);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Settings
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Currency
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Configure how prices are stored and optionally displayed in a
              secondary currency. Existing orders, menu totals, and receipts
              continue to work exactly as before.
            </p>
          </div>

          <Link
            to="/dashboard/settings"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
          >
            ← Back to Settings
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Currency Settings
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Pick the base currency used for price entry. Enable a secondary
              display currency to show customers both prices side-by-side in a
              future phase.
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
              <FieldLabel required>Base Currency</FieldLabel>
              <select
                value={baseCurrency}
                onChange={(e) => handleBaseChange(e.target.value)}
                disabled={saving}
                className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm transition focus:border-[var(--color-primary)] focus:outline-none focus:ring-4 focus:ring-[color:var(--color-primary)]/15 disabled:opacity-60"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                The currency prices are entered and stored in.
              </p>
            </div>

            <div>
              <FieldLabel>Secondary Currency</FieldLabel>
              <select
                value={secondaryCurrency}
                onChange={(e) => handleSecondaryChange(e.target.value)}
                disabled={saving || !showSecondaryCurrency}
                className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm transition focus:border-[var(--color-primary)] focus:outline-none focus:ring-4 focus:ring-[color:var(--color-primary)]/15 disabled:opacity-60"
              >
                {CURRENCY_OPTIONS.filter(
                  (opt) => opt.value !== baseCurrency
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                {showSecondaryCurrency
                  ? "Shown alongside the base currency in a future phase."
                  : "Enable the toggle below to configure a secondary display currency."}
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <input
                  type="checkbox"
                  checked={showSecondaryCurrency}
                  onChange={(e) => handleToggleSecondary(e.target.checked)}
                  disabled={saving}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/30"
                />
                <span>
                  <span className="block text-sm font-bold text-slate-900">
                    Show Secondary Currency
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    When enabled, the customer-facing surfaces will be able to
                    display prices in both currencies. Conversion logic is
                    introduced in a later phase; enabling this alone does not
                    change any existing behaviour.
                  </span>
                </span>
              </label>
            </div>

            <div className="md:col-span-2">
              <FieldLabel required={showSecondaryCurrency}>
                Exchange Rate
              </FieldLabel>
              <div className="flex items-center gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white pl-3 pr-1 shadow-sm focus-within:border-red-600 focus-within:ring-4 focus-within:ring-red-100">
                  <span className="shrink-0 text-xs font-bold uppercase tracking-[0.15em] text-slate-500">
                    1 {baseCurrency} =
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={exchangeRate}
                    onChange={(e) => handleRateChange(e.target.value)}
                    disabled={saving || !showSecondaryCurrency}
                    placeholder={showSecondaryCurrency ? "e.g. 89500" : "—"}
                    className="h-11 w-full min-w-0 border-none bg-transparent text-right text-sm font-extrabold tabular-nums text-slate-900 outline-none disabled:opacity-60"
                  />
                  <span className="shrink-0 pr-3 text-xs font-bold uppercase tracking-[0.15em] text-slate-500">
                    {secondaryCurrency}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Required only when Show Secondary Currency is enabled. Stored
                as a decimal (up to 4 decimal places).
              </p>
            </div>
          </div>
        )}

        {formError && !loading && !loadError ? (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
          >
            {formError}
          </div>
        ) : null}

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
            <span>{saving ? "Saving..." : "Save Currency Settings"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}


