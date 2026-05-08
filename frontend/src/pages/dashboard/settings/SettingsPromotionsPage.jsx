import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createPromoCode,
  deletePromoCode,
  listPromoCodes,
  togglePromoCode,
  updatePromoCode,
} from "../../../services/promoCodesService";
import { formatCurrency, resolveCurrencyCode } from "../../../utils/currency";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";

/**
 * Settings — Promotions (restaurant-scoped promo codes).
 *
 * Full CRUD UI sitting inside the existing Settings layout at
 * `/dashboard/settings/promotions`. Mirrors the design language of
 * the Currency / POS settings pages: rounded cards, teal accents,
 * slate typography, clean save/error states.
 *
 * Backend contract is restaurant-scoped on the server side via the
 * authenticated user — the frontend never sends a restaurant id.
 *
 * Scope handled here:
 *   - List promo codes (active-first, newest-first).
 *   - Create a new promo (code, type, value, limits, expiry).
 *   - Edit an existing promo.
 *   - Toggle enable / disable inline.
 *   - Delete with confirmation.
 *
 * Intentionally NOT handled here:
 *   - Consumption analytics beyond `used_count`.
 *   - Bulk import, coupon generation, campaigns.
 */

const TYPE_OPTIONS = [
  { value: "percent", label: "Percent (%)" },
  { value: "fixed", label: "Fixed amount" },
];

function toDateInput(value) {
  if (!value) return "";
  try {
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return "";
  }
}

function formatValue(promo, currency) {
  if (!promo) return "—";
  if (promo.type === "fixed") {
    return formatCurrency(
      Number(promo.value || 0),
      resolveCurrencyCode(promo?.currency, currency)
    );
  }
  return `${Number(promo.value || 0).toFixed(0)}%`;
}

function promoStatusLabel(promo) {
  if (!promo) return { label: "—", tone: "slate" };
  if (!promo.is_active) return { label: "Disabled", tone: "slate" };
  if (promo.is_expired) return { label: "Expired", tone: "rose" };
  if (
    promo.usage_limit !== null &&
    promo.usage_limit !== undefined &&
    Number(promo.used_count || 0) >= Number(promo.usage_limit)
  ) {
    return { label: "Limit reached", tone: "rose" };
  }
  return { label: "Active", tone: "emerald" };
}

const EMPTY_FORM = {
  id: null,
  code: "",
  type: "percent",
  value: "10",
  min_order: "",
  max_discount: "",
  expires_at: "",
  usage_limit: "",
  is_active: true,
};

function FieldLabel({ children, required }) {
  return (
    <label className="mb-2 block text-sm font-bold text-slate-800">
      {children}
      {required ? <span className="ml-1 text-rose-500">*</span> : null}
    </label>
  );
}

function TextInput({ value, onChange, type = "text", disabled, placeholder, error }) {
  return (
    <>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm outline-none transition focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
            : "border-slate-200 focus:border-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/15"
        }`}
      />
      {error ? (
        <p className="mt-1 text-xs font-semibold text-rose-600">{error}</p>
      ) : null}
    </>
  );
}

function ToneBadge({ tone, children }) {
  const palette = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rose: "bg-rose-50 text-rose-700 border-rose-200",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
  }[tone || "slate"];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.12em] ${palette}`}
    >
      {children}
    </span>
  );
}

export default function SettingsPromotionsPage() {
  const [rows, setRows] = useState([]);
  const [currency, setCurrency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);

  const [pendingRowId, setPendingRowId] = useState(null);
  const [deleteTargetPromo, setDeleteTargetPromo] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await listPromoCodes();
      setRows(Array.isArray(response?.promo_codes) ? response.promo_codes : []);
      setCurrency(resolveCurrencyCode(response?.currency));
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to load promo codes.";
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isEditing = form.id !== null;

  const setField = useCallback((key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    setBanner(null);
  }, []);

  const resetForm = useCallback(() => {
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setBanner(null);
  }, []);

  const startEdit = useCallback((promo) => {
    setForm({
      id: promo.id,
      code: promo.code || "",
      type: promo.type === "fixed" ? "fixed" : "percent",
      value: String(promo.value ?? ""),
      min_order:
        promo.min_order !== null && promo.min_order !== undefined
          ? String(promo.min_order)
          : "",
      max_discount:
        promo.max_discount !== null && promo.max_discount !== undefined
          ? String(promo.max_discount)
          : "",
      expires_at: toDateInput(promo.expires_at),
      usage_limit:
        promo.usage_limit !== null && promo.usage_limit !== undefined
          ? String(promo.usage_limit)
          : "",
      is_active: Boolean(promo.is_active),
    });
    setFieldErrors({});
    setBanner(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const validate = useCallback(() => {
    const errors = {};
    const code = form.code.trim();
    if (!code) errors.code = "Code is required.";
    else if (code.length > 64) errors.code = "Code is too long (max 64).";

    const value = Number(form.value);
    if (!Number.isFinite(value) || value < 0)
      errors.value = "Enter a non-negative value.";
    else if (form.type === "percent" && value > 100)
      errors.value = "Percent cannot exceed 100.";

    const minOrder = form.min_order.trim();
    if (minOrder !== "") {
      const n = Number(minOrder);
      if (!Number.isFinite(n) || n < 0)
        errors.min_order = "Enter a non-negative amount.";
    }

    const maxDiscount = form.max_discount.trim();
    if (maxDiscount !== "") {
      const n = Number(maxDiscount);
      if (!Number.isFinite(n) || n < 0)
        errors.max_discount = "Enter a non-negative amount.";
    }

    const usageLimit = form.usage_limit.trim();
    if (usageLimit !== "") {
      const n = Number(usageLimit);
      if (!Number.isInteger(n) || n < 1)
        errors.usage_limit = "Enter a whole number ≥ 1.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }, [form]);

  const buildPayload = useCallback(() => {
    const payload = {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value: Number(form.value),
      is_active: Boolean(form.is_active),
    };
    if (form.min_order.trim() !== "") payload.min_order = Number(form.min_order);
    else payload.min_order = null;
    if (form.max_discount.trim() !== "")
      payload.max_discount = Number(form.max_discount);
    else payload.max_discount = null;
    if (form.usage_limit.trim() !== "")
      payload.usage_limit = Number(form.usage_limit);
    else payload.usage_limit = null;
    if (form.expires_at.trim() !== "") payload.expires_at = form.expires_at;
    else payload.expires_at = null;
    return payload;
  }, [form]);

  const handleSubmit = useCallback(async () => {
    if (saving) return;
    if (!validate()) return;

    const payload = buildPayload();
    setSaving(true);
    setBanner(null);
    try {
      if (isEditing) {
        await updatePromoCode(form.id, payload);
        setBanner({ type: "success", text: "Promo code updated." });
      } else {
        await createPromoCode(payload);
        setBanner({ type: "success", text: "Promo code created." });
      }
      resetForm();
      await load();
    } catch (err) {
      const serverErrors = err?.response?.data?.errors;
      if (serverErrors && typeof serverErrors === "object") {
        const mapped = {};
        for (const [key, messages] of Object.entries(serverErrors)) {
          if (Array.isArray(messages) && messages.length > 0) {
            mapped[key] = String(messages[0]);
          }
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
      }
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save promo code.";
      setBanner({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }, [saving, validate, buildPayload, isEditing, form.id, load, resetForm]);

  const handleToggle = useCallback(
    async (promo) => {
      if (!promo?.id || pendingRowId) return;
      setPendingRowId(promo.id);
      try {
        await togglePromoCode(promo.id, !promo.is_active);
        await load();
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to toggle promo.";
        setBanner({ type: "error", text: msg });
      } finally {
        setPendingRowId(null);
      }
    },
    [pendingRowId, load]
  );

  const handleDelete = useCallback(
    async (promo) => {
      if (!promo?.id || pendingRowId) return;
      setPendingRowId(promo.id);
      try {
        await deletePromoCode(promo.id);
        if (form.id === promo.id) resetForm();
        setBanner({ type: "success", text: "Promo code deleted." });
        await load();
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to delete promo.";
        setBanner({ type: "error", text: msg });
      } finally {
        setPendingRowId(null);
      }
    },
    [pendingRowId, load, form.id, resetForm]
  );

  const visibleRows = useMemo(() => rows, [rows]);
  const displayCurrency = resolveCurrencyCode(currency);
  const displayCurrencyLabel = displayCurrency || "currency";

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTargetPromo)}
        title="Delete promo code"
        message={
          deleteTargetPromo
            ? `Delete promo code "${deleteTargetPromo.code}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        danger
        busy={pendingRowId !== null}
        onCancel={() => setDeleteTargetPromo(null)}
        onConfirm={async () => {
          if (!deleteTargetPromo) return;
          await handleDelete(deleteTargetPromo);
          setDeleteTargetPromo(null);
        }}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Settings
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Promotions
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Create and manage promo codes for your public shop. Codes are
              validated at checkout and the discount is stored on every order
              that uses them.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {isEditing ? "Edit promo code" : "New promo code"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isEditing
                ? "Update rules for this code. Usage count is preserved."
                : "Define the rules for a new code. Customers enter it at checkout."}
            </p>
          </div>
          {isEditing ? (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <FieldLabel required>Code</FieldLabel>
            <TextInput
              value={form.code}
              onChange={(v) => setField("code", v.toUpperCase())}
              placeholder="SAVE10"
              disabled={saving}
              error={fieldErrors.code}
            />
          </div>

          <div>
            <FieldLabel required>Type</FieldLabel>
            <select
              value={form.type}
              onChange={(e) => setField("type", e.target.value)}
              disabled={saving}
              className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm transition focus:border-[var(--color-primary)] focus:outline-none focus:ring-4 focus:ring-[color:var(--color-primary)]/15 disabled:opacity-60"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel required>
              {form.type === "percent"
                ? "Percent value (0-100)"
                : `Fixed amount (${displayCurrencyLabel})`}
            </FieldLabel>
            <TextInput
              value={form.value}
              onChange={(v) => setField("value", v)}
              placeholder={form.type === "percent" ? "10" : "5.00"}
              disabled={saving}
              error={fieldErrors.value}
              type="number"
            />
          </div>

          <div>
            <FieldLabel>{`Minimum order (${displayCurrencyLabel})`}</FieldLabel>
            <TextInput
              value={form.min_order}
              onChange={(v) => setField("min_order", v)}
              placeholder="Optional, e.g. 15"
              disabled={saving}
              error={fieldErrors.min_order}
              type="number"
            />
          </div>

          <div>
            <FieldLabel>{`Max discount (${displayCurrencyLabel})`}</FieldLabel>
            <TextInput
              value={form.max_discount}
              onChange={(v) => setField("max_discount", v)}
              placeholder="Optional cap for percent codes"
              disabled={saving}
              error={fieldErrors.max_discount}
              type="number"
            />
          </div>

          <div>
            <FieldLabel>Usage limit</FieldLabel>
            <TextInput
              value={form.usage_limit}
              onChange={(v) => setField("usage_limit", v)}
              placeholder="Optional, total redemptions"
              disabled={saving}
              error={fieldErrors.usage_limit}
              type="number"
            />
          </div>

          <div>
            <FieldLabel>Expires on</FieldLabel>
            <TextInput
              value={form.expires_at}
              onChange={(v) => setField("expires_at", v)}
              disabled={saving}
              error={fieldErrors.expires_at}
              type="date"
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
              <input
                type="checkbox"
                checked={Boolean(form.is_active)}
                onChange={(e) => setField("is_active", e.target.checked)}
                disabled={saving}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/30"
              />
              <span>
                <span className="block text-sm font-bold text-slate-900">
                  Active
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  Only active codes can be applied at checkout. You can toggle
                  this any time without losing the code's settings.
                </span>
              </span>
            </label>
          </div>
        </div>

        {banner ? (
          <div
            role="status"
            className={
              banner.type === "success"
                ? "mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
                : "mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            }
          >
            {banner.text}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || loading}
            aria-busy={saving ? "true" : "false"}
            className="ui-btn ui-btn--primary font-bold disabled:cursor-not-allowed"
          >
            {saving ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : null}
            <span>
              {saving
                ? "Saving..."
                : isEditing
                ? "Save changes"
                : "Create promo code"}
            </span>
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Your promo codes
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Codes are always tenant-scoped and never visible to other
              restaurants.
            </p>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--color-primary)]">
            {visibleRows.length} total
          </span>
        </div>

        {loading ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm font-semibold text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-red-600" />
            Loading promo codes...
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {loadError}
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm font-semibold text-slate-500">
            No promo codes yet. Create your first one above.
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Code
                  </th>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Value
                  </th>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Min order
                  </th>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Usage
                  </th>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Expires
                  </th>
                  <th className="px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {visibleRows.map((promo) => {
                  const status = promoStatusLabel(promo);
                  const isPending = pendingRowId === promo.id;
                  return (
                    <tr key={promo.id} className="text-slate-800">
                      <td className="whitespace-nowrap px-4 py-3 font-black text-slate-900">
                        {promo.code}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                        {formatValue(promo, displayCurrency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">
                        {promo.min_order !== null && promo.min_order !== undefined
                          ? formatCurrency(
                              Number(promo.min_order),
                              resolveCurrencyCode(promo?.currency, displayCurrency)
                            )
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">
                        {promo.used_count || 0}
                        {promo.usage_limit !== null && promo.usage_limit !== undefined
                          ? ` / ${promo.usage_limit}`
                          : ""}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {promo.expires_at
                          ? new Date(promo.expires_at).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <ToneBadge tone={status.tone}>{status.label}</ToneBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggle(promo)}
                            disabled={isPending}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                          >
                            {promo.is_active ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(promo)}
                            disabled={isPending || saving}
                            className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--color-primary)] transition hover:bg-red-100 disabled:opacity-60"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetPromo(promo)}
                            disabled={isPending}
                            className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}


