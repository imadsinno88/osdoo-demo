import { useEffect, useMemo, useState } from "react";
import { getPlans } from "../../services/adminService";
import {
  createPlan,
  deletePlan,
  updatePlan,
} from "../../services/subscriptionService";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

/**
 * Keys we manage in the form (everything else in `extra_features` is preserved).
 * Matches {@see \App\Models\Restaurant::PRODUCT_PLAN_FLAG_KEYS} and limit keys.
 */
const CORE_PLAN_SCHEMA_KEYS = new Set([
  "stories",
  "max_items",
  "max_categories",
  "analytics",
  "pdf_export",
  "campaigns",
  "pos",
  "customers_export",
  "smart_ranking",
  "max_marketplace_categories",
  "max_store_banners",
  "max_store_sections",
  "max_marketplace_promotions",
]);

const defaultFeatureFields = {
  stories: true,
  analytics: true,
  pdf_export: true,
  campaigns: true,
  pos: true,
  customers_export: true,
  smart_ranking: true,
  max_items: "20",
  max_categories: "5",
  max_marketplace_categories: "0",
  max_store_banners: "0",
  max_store_sections: "0",
  max_marketplace_promotions: "0",
};

const emptyForm = {
  id: null,
  name: "",
  price: "0",
  duration_days: "30",
  features: { ...defaultFeatureFields },
  extra_features: {},
  is_active: true,
};

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

function formatBoolLine(label, on) {
  return `${label}: ${on ? "Enabled" : "Disabled"}`;
}

/** Human-readable lines for the plan list (matches backend enforcement keys). */
function formatReadableFeatureLines(features) {
  const f = features && typeof features === "object" ? features : {};
  const isTrue = (key) => toBoolOn(f, key, true);

  const maxItems = Number(f.max_items);
  const maxCat = Number(f.max_categories);
  const maxMarketplaceCategories = Number(f.max_marketplace_categories);
  const maxStoreBanners = Number(f.max_store_banners);
  const maxStoreSections = Number(f.max_store_sections);
  const maxPromotions = Number(f.max_marketplace_promotions);

  return [
    formatBoolLine("Analytics", isTrue("analytics")),
    formatBoolLine("PDF export", isTrue("pdf_export")),
    formatBoolLine("Campaigns", isTrue("campaigns")),
    formatBoolLine("POS", isTrue("pos")),
    formatBoolLine("Stories", isTrue("stories")),
    formatBoolLine("Customer export (CSV / WhatsApp)", isTrue("customers_export")),
    formatBoolLine("Smart ranking", isTrue("smart_ranking")),
    `Max Items: ${
      Number.isFinite(maxItems) && maxItems > 0 ? String(maxItems) : "—"
    }`,
    `Max Categories: ${
      Number.isFinite(maxCat) && maxCat > 0 ? String(maxCat) : "—"
    }`,
    `Marketplace Categories: ${
      Number.isFinite(maxMarketplaceCategories) && maxMarketplaceCategories >= 0
        ? maxMarketplaceCategories === 0
          ? "Unlimited"
          : String(maxMarketplaceCategories)
        : "Unlimited"
    }`,
    `Store Banners: ${
      Number.isFinite(maxStoreBanners) && maxStoreBanners >= 0
        ? maxStoreBanners === 0
          ? "Unlimited"
          : String(maxStoreBanners)
        : "Unlimited"
    }`,
    `Store Sections: ${
      Number.isFinite(maxStoreSections) && maxStoreSections >= 0
        ? maxStoreSections === 0
          ? "Unlimited"
          : String(maxStoreSections)
        : "Unlimited"
    }`,
    `Promotions: ${
      Number.isFinite(maxPromotions) && maxPromotions >= 0
        ? maxPromotions === 0
          ? "Unlimited"
          : String(maxPromotions)
        : "Unlimited"
    }`,
  ];
}

function toBoolOn(source, key, whenMissing) {
  if (!source || typeof source !== "object" || !(key in source)) {
    return whenMissing;
  }
  const raw = source[key];
  if (raw === true || raw === 1 || raw === "1") return true;
  if (raw === false || raw === 0 || raw === "0") return false;
  if (typeof raw === "string" && raw.toLowerCase() === "true") return true;
  if (typeof raw === "string" && raw.toLowerCase() === "false") return false;
  return Boolean(raw);
}

function hydrateFeatureState(features) {
  const source = features && typeof features === "object" ? features : {};
  // Missing keys: default to enabled (legacy plans / backward compatible with backend).
  const onWhenMissing = true;

  const next = {
    stories: toBoolOn(source, "stories", onWhenMissing),
    analytics: toBoolOn(source, "analytics", onWhenMissing),
    pdf_export: toBoolOn(source, "pdf_export", onWhenMissing),
    campaigns: toBoolOn(source, "campaigns", onWhenMissing),
    pos: toBoolOn(source, "pos", onWhenMissing),
    customers_export: toBoolOn(source, "customers_export", onWhenMissing),
    smart_ranking: toBoolOn(source, "smart_ranking", onWhenMissing),
    max_items: String(
      source.max_items != null && source.max_items !== ""
        ? source.max_items
        : defaultFeatureFields.max_items
    ),
    max_categories: String(
      source.max_categories != null && source.max_categories !== ""
        ? source.max_categories
        : defaultFeatureFields.max_categories
    ),
    max_marketplace_categories: String(
      source.max_marketplace_categories != null && source.max_marketplace_categories !== ""
        ? source.max_marketplace_categories
        : defaultFeatureFields.max_marketplace_categories
    ),
    max_store_banners: String(
      source.max_store_banners != null && source.max_store_banners !== ""
        ? source.max_store_banners
        : defaultFeatureFields.max_store_banners
    ),
    max_store_sections: String(
      source.max_store_sections != null && source.max_store_sections !== ""
        ? source.max_store_sections
        : defaultFeatureFields.max_store_sections
    ),
    max_marketplace_promotions: String(
      source.max_marketplace_promotions != null && source.max_marketplace_promotions !== ""
        ? source.max_marketplace_promotions
        : defaultFeatureFields.max_marketplace_promotions
    ),
  };

  const extra = Object.fromEntries(
    Object.entries(source).filter(([key]) => !CORE_PLAN_SCHEMA_KEYS.has(key))
  );

  return { features: next, extra_features: extra };
}

function buildFeaturesPayload(form) {
  const payload = { ...(form.extra_features || {}) };

  const maxItems = Math.max(
    1,
    parseInt(String(form.features?.max_items ?? "1"), 10) || 1
  );
  const maxCat = Math.max(
    1,
    parseInt(String(form.features?.max_categories ?? "1"), 10) || 1
  );

  payload.stories = Boolean(form.features?.stories);
  payload.analytics = Boolean(form.features?.analytics);
  payload.pdf_export = Boolean(form.features?.pdf_export);
  payload.campaigns = Boolean(form.features?.campaigns);
  payload.pos = Boolean(form.features?.pos);
  payload.customers_export = Boolean(form.features?.customers_export);
  payload.smart_ranking = Boolean(form.features?.smart_ranking);
  payload.max_items = maxItems;
  payload.max_categories = maxCat;
  payload.max_marketplace_categories = Math.max(
    0,
    parseInt(String(form.features?.max_marketplace_categories ?? "0"), 10) || 0
  );
  payload.max_store_banners = Math.max(
    0,
    parseInt(String(form.features?.max_store_banners ?? "0"), 10) || 0
  );
  payload.max_store_sections = Math.max(
    0,
    parseInt(String(form.features?.max_store_sections ?? "0"), 10) || 0
  );
  payload.max_marketplace_promotions = Math.max(
    0,
    parseInt(String(form.features?.max_marketplace_promotions ?? "0"), 10) || 0
  );

  return payload;
}

function planToForm(plan) {
  const hydrated = hydrateFeatureState(plan.features || {});

  return {
    id: plan.id,
    name: plan.name || "",
    price: String(plan.price ?? 0),
    duration_days: String(plan.duration_days ?? 30),
    features: hydrated.features,
    extra_features: hydrated.extra_features,
    is_active: plan.is_active !== false,
  };
}

function PlanProductFeatureToggles({ formFeatures, onToggleFeature }) {
  const rows = [
    {
      key: "analytics",
      title: "Enable Analytics",
      desc: "Dashboard metrics and business insights for this plan.",
    },
    {
      key: "pdf_export",
      title: "Enable PDF Export",
      desc: "Allow owners to download daily, monthly, and quarterly analytics reports.",
    },
    {
      key: "campaigns",
      title: "Enable Campaigns",
      desc: "Marketing and promotional tools for the business owner.",
    },
    {
      key: "pos",
      title: "Enable POS",
      desc: "In-store / counter point-of-sale ordering on this plan.",
    },
    {
      key: "stories",
      title: "Enable Stories",
      desc: "Allow publishing public menu stories and highlights.",
    },
    {
      key: "customers_export",
      title: "Enable customer export (CSV / WhatsApp)",
      desc: "Let owners export customer data where the product supports it.",
    },
    {
      key: "smart_ranking",
      title: "Enable Smart Ranking",
      desc: "Trending, popular, and new-arrival ranking for grocery/store storefronts.",
    },
  ];

  return (
    <div className="mt-3 space-y-3">
      {rows.map((row) => (
        <label
          key={row.key}
          className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <input
            type="checkbox"
            checked={Boolean(formFeatures?.[row.key])}
            onChange={(e) => onToggleFeature(row.key, e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/30"
          />
          <span>
            <span className="block text-sm font-black text-slate-900">
              {row.title}
            </span>
            <span className="mt-1 block text-sm leading-5 text-slate-500">
              {row.desc}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}

function PlanLimitFields({ formFeatures, onChangeNumber }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Max items
        </span>
        <input
          type="number"
          min="1"
          value={formFeatures?.max_items ?? defaultFeatureFields.max_items}
          onChange={(e) => onChangeNumber("max_items", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Max categories
        </span>
        <input
          type="number"
          min="1"
          value={
            formFeatures?.max_categories ?? defaultFeatureFields.max_categories
          }
          onChange={(e) => onChangeNumber("max_categories", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Marketplace categories
        </span>
        <input
          type="number"
          min="0"
          value={
            formFeatures?.max_marketplace_categories ??
            defaultFeatureFields.max_marketplace_categories
          }
          onChange={(e) => onChangeNumber("max_marketplace_categories", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Store banners
        </span>
        <input
          type="number"
          min="0"
          value={
            formFeatures?.max_store_banners ??
            defaultFeatureFields.max_store_banners
          }
          onChange={(e) => onChangeNumber("max_store_banners", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Store sections
        </span>
        <input
          type="number"
          min="0"
          value={
            formFeatures?.max_store_sections ??
            defaultFeatureFields.max_store_sections
          }
          onChange={(e) => onChangeNumber("max_store_sections", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <label className="space-y-2">
        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
          Store promotions
        </span>
        <input
          type="number"
          min="0"
          value={
            formFeatures?.max_marketplace_promotions ??
            defaultFeatureFields.max_marketplace_promotions
          }
          onChange={(e) => onChangeNumber("max_marketplace_promotions", e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
        />
      </label>
      <p className="sm:col-span-2 text-xs font-medium text-slate-500">
        Use <span className="font-bold text-slate-700">0</span> for unlimited grocery/store access on these retail-only limits.
      </p>
    </div>
  );
}

export default function AdminPlansPage() {
  const {
    ready,
    loading: loadInitial,
    error: loadError,
    refreshError: loadRefreshError,
    run: runLoad,
  } = usePageInitialFetch();
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTargetPlan, setDeleteTargetPlan] = useState(null);

  useEffect(() => {
    loadPlans();
  }, []);

  async function loadPlans({ silent = false } = {}) {
    await runLoad(
      async () => {
        const next = await getPlans();
        setPlans(Array.isArray(next) ? next : []);
      },
      { silent, fallbackMessage: "Unable to load plans." }
    );
  }

  const safePlans = useMemo(
    () => (Array.isArray(plans) ? plans : []),
    [plans]
  );

  const activePlans = useMemo(
    () => safePlans.filter((plan) => plan.is_active !== false).length,
    [safePlans]
  );

  const previewFeatures = useMemo(() => buildFeaturesPayload(form), [form]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setMessage("");
    setActionError("");
  }

  function updateFeature(key, value) {
    setForm((prev) => ({
      ...prev,
      features: {
        ...(prev.features || {}),
        [key]: value,
      },
    }));
    setMessage("");
    setActionError("");
  }

  function resetForm() {
    setForm({
      ...emptyForm,
      features: { ...defaultFeatureFields },
      extra_features: {},
    });
    setMessage("");
    setActionError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setMessage("");
      setActionError("");

      const payload = {
        name: form.name.trim(),
        price: Number(form.price || 0),
        duration_days: Number(form.duration_days || 30),
        features: buildFeaturesPayload(form),
        is_active: form.is_active,
      };

      if (form.id) {
        await updatePlan(form.id, payload);
        setMessage("Plan updated successfully.");
      } else {
        await createPlan(payload);
        setMessage("Plan created successfully.");
      }

      resetForm();
      await loadPlans({ silent: true });
    } catch (err) {
      console.error("Failed to save plan:", err);
      setActionError(
        err?.response?.data?.message || err?.message || "Failed to save plan."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(plan) {
    try {
      setSaving(true);
      setMessage("");
      setActionError("");
      const result = await deletePlan(plan.id);
      setMessage(result?.message || "Plan updated successfully.");
      await loadPlans({ silent: true });
    } catch (err) {
      console.error("Failed to delete plan:", err);
      setActionError(
        err?.response?.data?.message || err?.message || "Failed to delete plan."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadInitial) {
    return (
      <PageLoadingPanel title="Plans" message="Loading subscription plans…" />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={loadError}
        onRetry={() => loadPlans()}
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTargetPlan)}
        title="Delete or deactivate plan"
        message={
          deleteTargetPlan
            ? `Delete or safely deactivate ${deleteTargetPlan.name}? Plans with subscriptions will be deactivated.`
            : ""
        }
        confirmLabel="Continue"
        danger
        busy={saving}
        onCancel={() => setDeleteTargetPlan(null)}
        onConfirm={async () => {
          if (!deleteTargetPlan) return;
          await handleDelete(deleteTargetPlan);
          setDeleteTargetPlan(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Subscription System
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Plans</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Create and manage subscription plans for businesses on the platform. Core
          limits (items, categories, stories) are enforced on the server.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total Plans
          </p>
          <p className="mt-2 text-3xl font-black text-slate-900">
            {safePlans.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-600">
            Active
          </p>
          <p className="mt-2 text-3xl font-black text-emerald-700">{activePlans}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Phase
          </p>
          <p className="mt-2 text-lg font-black text-slate-900">Core, no Stripe</p>
        </div>
      </div>

      {message ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      ) : null}

      <PageRefreshErrorBanner message={loadRefreshError} />
      {actionError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--color-primary)]">
          {actionError}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-xl font-black text-slate-900">
            {form.id ? "Edit Plan" : "Create Plan"}
          </h2>

          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Name
              </label>
              <input
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Price
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => updateField("price", e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Duration Days
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.duration_days}
                  onChange={(e) => updateField("duration_days", e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
                />
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => updateField("is_active", e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[color:var(--color-primary)]/30"
              />
              <span>
                <span className="block text-sm font-black text-slate-900">
                  Active
                </span>
                <span className="mt-1 block text-sm text-slate-500">
                  Active plans are shown to business owners and in plan assignment.
                </span>
              </span>
            </label>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Plan features</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-500">
                    Per-plan product toggles and limits, stored in{" "}
                    <span className="font-bold text-slate-700">features</span> JSON and
                    enforced on the server.
                  </p>
                </div>
                {Object.keys(form.extra_features || {}).length > 0 ? (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    +{Object.keys(form.extra_features).length} extra JSON key
                    {Object.keys(form.extra_features).length === 1 ? "" : "s"}{" "}
                    (preserved)
                  </span>
                ) : null}
              </div>

              <p className="mt-3 text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                Product access
              </p>
              <PlanProductFeatureToggles
                formFeatures={form.features}
                onToggleFeature={(key, v) => updateFeature(key, v)}
              />

              <p className="mt-6 text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                Menu limits
              </p>
              <PlanLimitFields
                formFeatures={form.features}
                onChangeNumber={(k, v) => updateFeature(k, v)}
              />

              <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <summary className="cursor-pointer text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                  JSON preview (read-only)
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                  {JSON.stringify(previewFeatures, null, 2)}
                </pre>
              </details>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : form.id ? "Save Plan" : "Create Plan"}
            </button>
            {form.id ? (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black text-slate-900">Existing Plans</h2>

          {safePlans.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              No plans found
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {safePlans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-[22px] border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {plan.name}
                        </h3>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            plan.is_active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {plan.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-700">
                                {formatMoney(
                                  plan.price,
                                  resolveCurrencyCode(plan.currency)
                                )}{" "}
                                · {plan.duration_days} days
                      </p>
                      <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
                        {formatReadableFeatureLines(plan.features).map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setForm(planToForm(plan))}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetPlan(plan)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold text-[var(--color-primary)] transition hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


