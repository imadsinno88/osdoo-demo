import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getBrands } from "../../services/brandService";
import { getItems } from "../../services/itemService";
import { getMarketplaceCategories } from "../../services/marketplaceCategoryService";
import {
  createMarketplacePromotion,
  deleteMarketplacePromotion,
  getMarketplacePromotions,
  updateMarketplacePromotion,
} from "../../services/marketplacePromotionService";
import { getStoredRestaurant } from "../../utils/authStorage";
import {
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../../utils/businessMode";
import { featureLimit } from "../../utils/planAccess";

const EMPTY_FORM = {
  title: "",
  type: "percentage",
  value: "",
  applies_to: "all",
  item_id: "",
  marketplace_category_id: "",
  brand_id: "",
  starts_at: "",
  ends_at: "",
  is_active: true,
  sort_order: 0,
};

const TYPE_OPTIONS = [
  { value: "percentage", label: "Percentage" },
  { value: "fixed", label: "Fixed amount" },
];

const APPLIES_TO_OPTIONS = [
  { value: "all", label: "All items" },
  { value: "item", label: "Specific item" },
  { value: "category", label: "Marketplace category" },
  { value: "brand", label: "Brand" },
];

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }

  return err?.response?.data?.message || err?.message || fallback;
}

function normalizeDateForInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function trimTitle(text) {
  return String(text || "").trim();
}

function formatPromotionValue(type, value) {
  const numeric = Number(value || 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const compact = Number.isInteger(safe) ? String(safe) : safe.toFixed(2);

  return type === "percentage" ? `${compact}% OFF` : `-${compact}`;
}

function buildDescendantMap(flatCategories) {
  const byParent = new Map();

  flatCategories.forEach((category) => {
    const parentId = Number(category?.parent_id);
    const categoryId = Number(category?.id);

    if (!Number.isFinite(categoryId)) return;

    if (!byParent.has(parentId)) {
      byParent.set(parentId, []);
    }

    byParent.get(parentId).push(categoryId);
  });

  const descendants = new Map();

  function collect(id) {
    if (descendants.has(id)) {
      return descendants.get(id);
    }

    const result = new Set([id]);
    const children = byParent.get(id) || [];

    children.forEach((childId) => {
      collect(childId).forEach((nestedId) => result.add(nestedId));
    });

    descendants.set(id, result);
    return result;
  }

  flatCategories.forEach((category) => {
    const id = Number(category?.id);
    if (Number.isFinite(id)) {
      collect(id);
    }
  });

  return descendants;
}

function countAffectedItems(config, items, descendantMap) {
  if (!Array.isArray(items) || items.length === 0) return 0;

  switch (config?.applies_to) {
    case "item":
      return items.filter((item) => Number(item.id) === Number(config.item_id)).length;
    case "category": {
      const selectedId = Number(config.marketplace_category_id);
      if (!Number.isFinite(selectedId)) return 0;
      const allowedIds = descendantMap.get(selectedId) || new Set([selectedId]);
      return items.filter((item) =>
        allowedIds.has(Number(item.marketplace_category_id))
      ).length;
    }
    case "brand":
      return items.filter((item) => Number(item.brand_id) === Number(config.brand_id)).length;
    case "all":
    default:
      return items.length;
  }
}

function targetSummary(promotion) {
  switch (promotion?.applies_to) {
    case "item":
      return promotion?.item_name || "Specific item";
    case "category":
      return promotion?.marketplace_category_name || "Marketplace category";
    case "brand":
      return promotion?.brand_name || "Brand";
    default:
      return "All items";
  }
}

export default function MarketplacePromotionsPage() {
  const restaurant = getStoredRestaurant();
  const businessMode = resolveBusinessMode(restaurant?.business_mode || restaurant);
  const isAllowed = isRetailBusinessMode(businessMode) || isHybridMode(businessMode);
  const promotionLimit = featureLimit(restaurant, "max_marketplace_promotions");

  const [promotions, setPromotions] = useState([]);
  const [items, setItems] = useState([]);
  const [brands, setBrands] = useState([]);
  const [flatCategories, setFlatCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const descendantMap = useMemo(
    () => buildDescendantMap(flatCategories),
    [flatCategories]
  );

  const affectedItemsCount = useMemo(
    () => countAffectedItems(form, items, descendantMap),
    [descendantMap, form, items]
  );

  async function load() {
    if (!isAllowed) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [promotionData, itemData, brandData, categoryData] = await Promise.all([
        getMarketplacePromotions(),
        getItems().catch(() => []),
        getBrands().catch(() => []),
        getMarketplaceCategories().catch(() => ({ flatCategories: [] })),
      ]);

      setPromotions(Array.isArray(promotionData) ? promotionData : []);
      setItems(Array.isArray(itemData) ? itemData : []);
      setBrands(Array.isArray(brandData) ? brandData : []);
      setFlatCategories(
        Array.isArray(categoryData?.flatCategories) ? categoryData.flatCategories : []
      );
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to load promotions."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [isAllowed]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEdit(promotion) {
    setEditingId(promotion.id);
    setForm({
      title: promotion.title || "",
      type: promotion.type || "percentage",
      value: promotion.value ?? "",
      applies_to: promotion.applies_to || "all",
      item_id: promotion.item_id ?? "",
      marketplace_category_id: promotion.marketplace_category_id ?? "",
      brand_id: promotion.brand_id ?? "",
      starts_at: normalizeDateForInput(promotion.starts_at),
      ends_at: normalizeDateForInput(promotion.ends_at),
      is_active: Boolean(promotion.is_active ?? true),
      sort_order: promotion.sort_order ?? 0,
    });
    setShowForm(true);
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateField(key, value) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };

      if (key === "applies_to") {
        next.item_id = "";
        next.marketplace_category_id = "";
        next.brand_id = "";
      }

      return next;
    });
  }

  async function refreshPromotions() {
    const fresh = await getMarketplacePromotions();
    setPromotions(Array.isArray(fresh) ? fresh : []);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!trimTitle(form.title)) {
      setError("Promotion title is required.");
      return;
    }

    if (!editingId && createBlockedByPlan) {
      setError("Your plan limit for promotions has been reached.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        title: trimTitle(form.title),
        type: form.type,
        value: Number(form.value),
        applies_to: form.applies_to,
        item_id: form.applies_to === "item" && form.item_id ? Number(form.item_id) : null,
        marketplace_category_id:
          form.applies_to === "category" && form.marketplace_category_id
            ? Number(form.marketplace_category_id)
            : null,
        brand_id: form.applies_to === "brand" && form.brand_id ? Number(form.brand_id) : null,
        starts_at: form.starts_at,
        ends_at: form.ends_at,
        is_active: Boolean(form.is_active),
        sort_order: Number(form.sort_order || 0),
      };

      if (editingId) {
        await updateMarketplacePromotion(editingId, payload);
        setSuccess("Promotion updated successfully.");
      } else {
        await createMarketplacePromotion(payload);
        setSuccess("Promotion created successfully.");
      }

      await refreshPromotions();
      resetForm();
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to save promotion."));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(promotion) {
    try {
      setError("");
      setSuccess("");
      await updateMarketplacePromotion(promotion.id, {
        title: promotion.title,
        type: promotion.type,
        value: promotion.value,
        applies_to: promotion.applies_to,
        item_id: promotion.item_id,
        marketplace_category_id: promotion.marketplace_category_id,
        brand_id: promotion.brand_id,
        starts_at: normalizeDateForInput(promotion.starts_at),
        ends_at: normalizeDateForInput(promotion.ends_at),
        is_active: !promotion.is_active,
        sort_order: promotion.sort_order ?? 0,
      });
      await refreshPromotions();
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to update promotion visibility."));
    }
  }

  async function handleDelete(id) {
    try {
      setError("");
      setSuccess("");
      await deleteMarketplacePromotion(id);
      await refreshPromotions();
      setDeleteTarget(null);
      setSuccess("Promotion deleted successfully.");
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to delete promotion."));
    }
  }

  const stats = useMemo(() => {
    const active = promotions.filter((promotion) => Boolean(promotion.is_active)).length;
    const scheduled = promotions.filter(
      (promotion) => promotion.starts_at || promotion.ends_at
    ).length;

    return {
      total: promotions.length,
      active,
      scheduled,
    };
  }, [promotions]);
  const createBlockedByPlan = promotionLimit !== null && promotions.length >= promotionLimit;

  if (!isAllowed) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
            Storefront Marketing
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Promotions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
            Deals and discounts are available for grocery, store, and hybrid businesses only.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete promotion"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}" from your storefront deals?`
            : ""
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && handleDelete(deleteTarget.id)}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Storefront Marketing
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Promotions
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Create item, category, brand, or store-wide deals without changing your base catalog prices.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Promotions
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">{stats.active}</div>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
            Scheduled
          </div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">{stats.scheduled}</div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      ) : null}

      {promotionLimit !== null ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Promotions used: <span className="font-bold">{promotions.length} / {promotionLimit}</span>
          {createBlockedByPlan
            ? ". Your plan limit has been reached. Existing promotions can still be edited or deleted."
            : "."}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              {editingId ? "Edit Promotion" : "Deals Setup"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose what the discount applies to and preview how many items it will affect.
            </p>
          </div>

          {!showForm ? (
            <button
              type="button"
              onClick={openCreate}
              disabled={createBlockedByPlan}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
            >
              Create Promotion
            </button>
          ) : null}
        </div>

        {showForm ? (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">Title</label>
              <input
                value={form.title}
                onChange={(event) => updateField("title", event.target.value)}
                placeholder="Fresh deals, Weekend offer..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">Scope</label>
              <select
                value={form.applies_to}
                onChange={(event) => updateField("applies_to", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              >
                {APPLIES_TO_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">Discount type</label>
              <select
                value={form.type}
                onChange={(event) => updateField("type", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              >
                {TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                {form.type === "percentage" ? "Percentage value" : "Fixed discount value"}
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.value}
                onChange={(event) => updateField("value", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>

            {form.applies_to === "item" ? (
              <div className="xl:col-span-2">
                <label className="mb-2 block text-sm font-bold text-slate-800">Item</label>
                <select
                  value={form.item_id}
                  onChange={(event) => updateField("item_id", event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                >
                  <option value="">— Select item —</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {form.applies_to === "category" ? (
              <div className="xl:col-span-2">
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Marketplace category
                </label>
                <select
                  value={form.marketplace_category_id}
                  onChange={(event) =>
                    updateField("marketplace_category_id", event.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                >
                  <option value="">— Select marketplace category —</option>
                  {flatCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {form.applies_to === "brand" ? (
              <div className="xl:col-span-2">
                <label className="mb-2 block text-sm font-bold text-slate-800">Brand</label>
                <select
                  value={form.brand_id}
                  onChange={(event) => updateField("brand_id", event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                >
                  <option value="">— Select brand —</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">Start date</label>
              <input
                type="date"
                value={form.starts_at}
                onChange={(event) => updateField("starts_at", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">End date</label>
              <input
                type="date"
                value={form.ends_at}
                onChange={(event) => updateField("ends_at", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">Sort order</label>
              <input
                type="number"
                min="0"
                value={form.sort_order}
                onChange={(event) => updateField("sort_order", event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>

            <div className="xl:self-end">
              <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => updateField("is_active", event.target.checked)}
                />
                <span className="text-sm font-semibold text-slate-700">Active promotion</span>
              </label>
            </div>

            <div className="xl:col-span-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {affectedItemsCount} item{affectedItemsCount === 1 ? "" : "s"} currently match this deal.
            </div>

            <div className="xl:col-span-2 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving || (!editingId && createBlockedByPlan)}
                className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {saving ? "Saving..." : editingId ? "Save changes" : "Create promotion"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">Current Promotions</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review active and scheduled grocery/store deals.
            </p>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {promotions.length} promotions
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center text-sm text-slate-500">
            Loading promotions...
          </div>
        ) : promotions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">No promotions yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              Create your first deal to highlight discounted items on the public shop.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {promotions.map((promotion) => {
              const count = countAffectedItems(promotion, items, descendantMap);

              return (
                <div
                  key={promotion.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {promotion.title}
                        </h3>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            promotion.is_active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {promotion.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-500">
                        {targetSummary(promotion)} · {count} affected item{count === 1 ? "" : "s"}
                      </p>
                    </div>

                    <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-white shadow-sm">
                      {formatPromotionValue(promotion.type, promotion.value)}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                      {promotion.applies_to}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                      {normalizeDateForInput(promotion.starts_at)} → {normalizeDateForInput(promotion.ends_at)}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                      Sort {Number(promotion.sort_order ?? 0)}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(promotion)}
                      className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggle(promotion)}
                      className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:-translate-y-0.5"
                    >
                      {promotion.is_active ? "Deactivate" : "Activate"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(promotion)}
                      className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
