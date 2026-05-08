import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import {
  getBrands,
} from "../../services/brandService";
import { getMarketplaceCategories } from "../../services/marketplaceCategoryService";
import ImageUploadField from "../../components/ImageUploadField";
import { getStoredRestaurant } from "../../utils/authStorage";
import {
  isFoodMode,
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../../utils/businessMode";
import { formatCurrency } from "../../utils/currency";
import { resolveStorageAssetUrl } from "../../utils/mediaUrl";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

const BARCODE_MAX_LEN = 64;

function normalizeItemsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  return [];
}

function normalizeCategoriesResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.categories)) return payload.categories;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.categories)) return payload.data.categories;
  return [];
}

function getItemImage(item) {
  const image = item?.image || item?.photo || item?.thumbnail || null;

  if (!image) return null;

  return resolveStorageAssetUrl(image);
}

function flattenMarketplaceCategories(nodes, acc = []) {
  nodes.forEach((node) => {
    acc.push(node);
    if (Array.isArray(node?.children) && node.children.length > 0) {
      flattenMarketplaceCategories(node.children, acc);
    }
  });

  return acc;
}

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [marketplaceCategories, setMarketplaceCategories] = useState([]);
  const [currency, setCurrency] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteTargetItemId, setDeleteTargetItemId] = useState(null);

  const [form, setForm] = useState(() => {
    const _rest = getStoredRestaurant();
    const _mode = resolveBusinessMode(_rest);
    return {
      category_id: "",
      name: "",
      barcode: "",
      description: "",
      price: "",
      image: "",
      brand_id: "",
      marketplace_category_id: "",
      is_available: true,
      // Batch C: item_kind default is derived from business mode at mount time.
      // retail modes default to 'retail'; restaurant + hybrid default to 'food'.
      item_kind: isRetailBusinessMode(_mode) ? "retail" : "food",
    };
  });

  const storedRestaurant = getStoredRestaurant();
  const businessMode = resolveBusinessMode(storedRestaurant);
  const brandsEnabled =
    isRetailBusinessMode(businessMode) || isHybridMode(businessMode);
  const marketplaceCategoriesEnabled = brandsEnabled;
  const showPosBarcodeExtraHint =
    !isFoodMode(businessMode) || isHybridMode(businessMode);

  // Batch C: default item_kind for new / reset forms.
  const defaultItemKind = isRetailBusinessMode(businessMode) ? "retail" : "food";

  // Batch C: for hybrid mode, retail-only fields (brand, marketplace category)
  // are only shown when the current form item_kind is 'retail'.
  const showBrandField = isHybridMode(businessMode)
    ? brandsEnabled && form.item_kind === "retail"
    : brandsEnabled;
  const showMarketplaceCategoryField = isHybridMode(businessMode)
    ? marketplaceCategoriesEnabled && form.item_kind === "retail"
    : marketplaceCategoriesEnabled;

  // Batch D: item-type convenience flags.
  // For single-mode accounts these are static (driven by businessMode alone).
  // For hybrid accounts they track the live form.item_kind selection.
  const isFoodItem = isHybridMode(businessMode)
    ? form.item_kind === "food"
    : !isRetailBusinessMode(businessMode);
  const isRetailItem = !isFoodItem;

  // Keep category_id visible for both item kinds. For retail items it is an
  // internal compatibility link; marketplace_category remains the real /shop
  // storefront organizer.
  const showCategoryField = true;

  // The first available restaurant category, used as a silent compatibility
  // fallback when submitting retail items so the backend foreign-key constraint
  // on category_id is always satisfied without burdening the owner.
  const hasCategories = categories.length > 0;
  const fallbackCategoryId = categories.length > 0 ? String(categories[0].id) : "";
  const categoryFieldLabel = isRetailItem ? "Internal category" : "Category";
  const categoryFieldPlaceholder = hasCategories
    ? isRetailItem
      ? "Select internal category"
      : "Select category"
    : "No categories available";

  useEffect(() => {
    if (editingId) return;
    if (!isRetailItem) return;
    if (!fallbackCategoryId) return;
    if (form.category_id) return;

    setForm((prev) =>
      prev.item_kind === "retail" && !prev.category_id
        ? { ...prev, category_id: fallbackCategoryId }
        : prev
    );
  }, [editingId, fallbackCategoryId, form.category_id, isRetailItem]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [itemsRes, categoriesRes, brandsRes, marketplaceCategoriesRes] = await Promise.all([
        api.get("/items"),
        api.get("/categories"),
        brandsEnabled ? getBrands() : Promise.resolve([]),
        marketplaceCategoriesEnabled
          ? getMarketplaceCategories()
          : Promise.resolve({ categories: [], flatCategories: [] }),
      ]);

      setItems(normalizeItemsResponse(itemsRes.data));
      setCategories(normalizeCategoriesResponse(categoriesRes.data));
      setBrands(Array.isArray(brandsRes) ? brandsRes : []);
      setMarketplaceCategories(
        Array.isArray(marketplaceCategoriesRes?.flatCategories)
          ? marketplaceCategoriesRes.flatCategories
          : flattenMarketplaceCategories(
              Array.isArray(marketplaceCategoriesRes?.categories)
                ? marketplaceCategoriesRes.categories
                : []
            )
      );
      setCurrency(
        String(itemsRes?.data?.currency || "").trim().toUpperCase() || null
      );
    } catch (err) {
      console.error("Failed to load items page data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load items data."
      );
      setItems([]);
      setCategories([]);
      setBrands([]);
      setMarketplaceCategories([]);
      setCurrency(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [brandsEnabled, marketplaceCategoriesEnabled]);

  const formatMoney = (value) => formatCurrency(Number(value || 0), currency);
  const selectedCategoryExists = categories.some(
    (category) => String(category.id) === String(form.category_id)
  );

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setError("");
    setSuccess("");
  }

  // Switching item kind clears fields that belong only to the other kind.
  // Retail keeps an internal category for backend compatibility, while
  // marketplace_category remains the real storefront organizer for /shop.
  function switchItemKind(newKind) {
    setForm((prev) => ({
      ...prev,
      item_kind: newKind,
      category_id: newKind === "retail" ? fallbackCategoryId : "",
      ...(newKind === "food"
        ? { marketplace_category_id: "", brand_id: "" }
        : {}),
    }));
    setError("");
    setSuccess("");
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      category_id: defaultItemKind === "retail" ? fallbackCategoryId : "",
      name: "",
      barcode: "",
      description: "",
      price: "",
      image: "",
      brand_id: "",
      marketplace_category_id: "",
      is_available: true,
      item_kind: defaultItemKind,
    });
  }

  function startEditItem(item) {
    setEditingId(item.id);
    setForm({
      category_id: String(item.category_id ?? ""),
      name: item.name || "",
      barcode: String(item?.barcode ?? ""),
      description: item.description || "",
      price: item.price ?? "",
      image: item.image || "",
      brand_id: String(item.brand_id ?? ""),
      marketplace_category_id: String(item.marketplace_category_id ?? ""),
      is_available: Boolean(item.is_available ?? item.available ?? true),
      // Batch C: populate from the stored value; fall back to mode default
      // so editing legacy items (no item_kind yet) still sends a valid value.
      item_kind: item.item_kind ?? defaultItemKind,
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleCreateOrUpdateItem(e) {
    e.preventDefault();

    // Batch D: validation is item-kind–aware.
    if (isFoodItem) {
      if (!hasCategories) {
        setError("Create a food category first before adding food items.");
        setSuccess("");
        return;
      }
      if (!form.category_id) {
        setError("Please select a category.");
        setSuccess("");
        return;
      }
      if (!selectedCategoryExists) {
        setError(
          "The selected category is no longer available. Please choose another category."
        );
        setSuccess("");
        return;
      }
    }

    if (isRetailItem && !hasCategories && !form.category_id) {
      // The backend requires a valid category_id even for retail items.
      // Without any restaurant category to use as a fallback, we cannot save.
      setError(
        "Create at least one category first — required for system compatibility."
      );
      setSuccess("");
      return;
    }

    const trimmedBarcode = String(form.barcode ?? "").trim();
    if (trimmedBarcode.length > BARCODE_MAX_LEN) {
      setError(`Barcode must be ${BARCODE_MAX_LEN} characters or fewer.`);
      setSuccess("");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const formData = new FormData();
      // Batch D: for retail items the restaurant category_id is auto-filled
      // from the first available category (backend requires a valid foreign
      // key regardless of item_kind). For food items the user selects it.
      // On edit, form.category_id already holds the item's existing category
      // so it is preferred over the fallback to avoid an unnecessary update.
      const categoryIdForSubmit = isRetailItem
        ? (form.category_id || fallbackCategoryId)
        : form.category_id;
      formData.append("category_id", String(Number(categoryIdForSubmit)));
      formData.append("name", form.name);
      formData.append("barcode", trimmedBarcode);
      formData.append("description", form.description || "");
      formData.append("price", String(Number(form.price || 0)));
      formData.append("is_available", form.is_available ? "1" : "0");
      // Always send item_kind so hybrid validation passes and non-hybrid
      // restaurants get a sensible explicit value on every save.
      formData.append("item_kind", form.item_kind || defaultItemKind);
      // Brand and marketplace category are only sent when they are relevant
      // to the current item kind (controlled by showBrandField /
      // showMarketplaceCategoryField). For food items these fields are not
      // appended so the backend update() preserve-existing path keeps any
      // previously stored values rather than receiving an empty string,
      // which would fail the nullable|integer backend validation rule.
      if (showBrandField && form.brand_id) {
        formData.append("brand_id", String(Number(form.brand_id)));
      }
      if (showMarketplaceCategoryField && form.marketplace_category_id) {
        formData.append(
          "marketplace_category_id",
          String(Number(form.marketplace_category_id))
        );
      }

      if (form.image && String(form.image).trim()) {
        formData.append("image", String(form.image).trim());
      } else {
        formData.append("image", "");
      }

      if (editingId) {
        formData.append("_method", "PUT");
        await api.post(`/items/${editingId}`, formData, {
          headers: {
            Accept: "application/json",
            "Content-Type": "multipart/form-data",
          },
        });
        setSuccess("Item updated successfully.");
      } else {
        await api.post("/items", formData, {
          headers: {
            Accept: "application/json",
            "Content-Type": "multipart/form-data",
          },
        });
        setSuccess("Item created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      console.error("Failed to save item:", err);

      const validationErrors = err?.response?.data?.errors;
      if (validationErrors && typeof validationErrors === "object") {
        const firstMessage = Object.values(validationErrors)?.flat?.()?.[0];
        setError(firstMessage || "Failed to save item.");
      } else {
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to save item."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteItem(itemId) {
    try {
      setDeletingId(itemId);
      setError("");
      setSuccess("");

      await api.delete(`/items/${itemId}`);

      setSuccess("Item deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Failed to delete item:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to delete item."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const total = items.length;
    const available = items.filter((item) =>
      Boolean(item.is_available ?? item.available ?? true)
    ).length;
    const unavailable = total - available;
    const priced = items.reduce(
      (sum, item) => sum + Number(item.price || 0),
      0
    );

    return {
      total,
      available,
      unavailable,
      priced,
      categories: categories.length,
      brands: brands.length,
      marketplaceCategories: marketplaceCategories.length,
    };
  }, [items, categories, brands, marketplaceCategories]);

  const marketplaceCategoryOptions = useMemo(() => {
    return marketplaceCategories.filter(Boolean);
  }, [marketplaceCategories]);

  const imagePreview = getItemImage({ image: form.image });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 xl:grid-cols-6">
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
        </div>
        <div className="h-[420px] animate-pulse rounded-2xl bg-white" />
        <div className="h-[320px] animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={deleteTargetItemId !== null}
        title="Delete item"
        message="Are you sure you want to delete this item?"
        confirmLabel="Delete"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetItemId(null)}
        onConfirm={async () => {
          if (deleteTargetItemId == null) return;
          await handleDeleteItem(deleteTargetItemId);
          setDeleteTargetItemId(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Menu Management
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Items</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Create, organize, and manage your restaurant items with a cleaner
          premium dashboard experience.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Items
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {stats.total}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Available
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {stats.available}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Unavailable
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {stats.unavailable}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Total Value
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {formatMoney(stats.priced)}
          </div>
        </div>

        <div className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">
            Categories Ready
          </div>
          <div className="mt-3 text-3xl font-extrabold text-violet-600">
            {stats.categories}
          </div>
        </div>
        {brandsEnabled ? (
          <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
              Brands Ready
            </div>
            <div className="mt-3 text-3xl font-extrabold text-cyan-600">
              {stats.brands}
            </div>
          </div>
        ) : null}
        {marketplaceCategoriesEnabled ? (
          <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-500">
              Marketplace Categories
            </div>
            <div className="mt-3 text-3xl font-extrabold text-indigo-600">
              {stats.marketplaceCategories}
            </div>
          </div>
        ) : null}
      </div>

      {/* Batch D: empty-state banners are item-kind–aware. */}
      {isFoodItem && !hasCategories ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                No food categories yet
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Create at least one food category before adding food items.
              </p>
            </div>
            <span className="inline-flex w-fit items-center justify-center rounded-2xl border border-amber-200 bg-white px-4 py-2 text-sm font-bold text-amber-700">
              Create categories first
            </span>
          </div>
        </div>
      ) : null}

      {isRetailItem && marketplaceCategoryOptions.length === 0 ? (
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                No marketplace categories yet
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Create marketplace categories to organize your store products.
              </p>
            </div>
            <span className="inline-flex w-fit items-center justify-center rounded-2xl border border-indigo-200 bg-white px-4 py-2 text-sm font-bold text-indigo-700">
              Create marketplace categories
            </span>
          </div>
        </div>
      ) : null}

      {editingId && form.category_id && !selectedCategoryExists ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          The category linked to this item is no longer available. Please select
          another category before saving.
        </div>
      ) : null}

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

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-black text-slate-900">
            {editingId ? "Edit Item" : "Create New Item"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Add or update a menu item with category, price, availability, and image.
          </p>
        </div>

        <form
          onSubmit={handleCreateOrUpdateItem}
          className="grid grid-cols-1 gap-4 xl:grid-cols-2"
        >
          {/* Batch C: item_kind toggle — only shown for hybrid restaurants.
              Choosing Food / Store product controls which public page the item
              appears on, and also gates the retail-only fields below. */}
          {isHybridMode(businessMode) ? (
            <div className="xl:col-span-2">
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Item type
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => switchItemKind("food")}
                  className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition
                    ${form.item_kind === "food"
                      ? "border-orange-400 bg-orange-50 text-orange-700 ring-2 ring-orange-200"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                >
                  Food item
                </button>
                <button
                  type="button"
                  onClick={() => switchItemKind("retail")}
                  className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition
                    ${form.item_kind === "retail"
                      ? "border-violet-400 bg-violet-50 text-violet-700 ring-2 ring-violet-200"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                >
                  Store product
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Food items appear on the restaurant menu. Store products appear in the shop.
              </p>
            </div>
          ) : null}

          {/* category_id remains visible for both item kinds. For retail items it
              is internal compatibility metadata; marketplace_category controls
              the storefront placement on /shop. */}
          {showCategoryField ? (
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                {categoryFieldLabel}
              </label>
              <select
                value={form.category_id}
                onChange={(e) => updateField("category_id", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                required
                disabled={!hasCategories}
              >
                <option value="">
                  {categoryFieldPlaceholder}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {isRetailItem ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  Internal category only. Store products do not appear on /menu; Marketplace category controls /shop.
                </p>
              ) : null}
            </div>
          ) : null}

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Item name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g. Lebanese Burger"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              required
            />
          </div>

          {showBrandField ? (
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Brand
              </label>
              <select
                value={form.brand_id}
                onChange={(e) => updateField("brand_id", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              >
                <option value="">No brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                    {brand.is_active === false ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
              {brands.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  No brands created yet. Create brands from the Brands page if you want to assign one.
                </p>
              ) : null}
            </div>
          ) : null}

          {showMarketplaceCategoryField ? (
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Marketplace category
              </label>
              <select
                value={form.marketplace_category_id}
                onChange={(e) =>
                  updateField("marketplace_category_id", e.target.value)
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              >
                <option value="">No marketplace category</option>
                {marketplaceCategoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.path || category.name}
                    {category.is_active === false ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
              {marketplaceCategoryOptions.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  No marketplace categories available yet. Create or update them from the Marketplace Categories page before assigning products.
                </p>
              ) : null}
            </div>
          ) : null}

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Barcode
            </label>
            <input
              type="text"
              value={form.barcode}
              onChange={(e) => updateField("barcode", e.target.value)}
              placeholder="Scan or enter barcode"
              autoComplete="off"
              spellCheck="false"
              maxLength={BARCODE_MAX_LEN}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Used by POS barcode scanner.
            </p>
            {showPosBarcodeExtraHint ? (
              <p className="mt-1 text-xs font-medium text-slate-500">
                Recommended for POS scanner support in grocery, store, and hybrid
                setups.
              </p>
            ) : null}
          </div>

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
              placeholder="0.00"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              required
            />
          </div>

          <div className="xl:col-span-2">
            <ImageUploadField
              label="Item Image"
              value={imagePreview || ""}
              folder="items"
              onChange={(url) => updateField("image", url)}
              helper="Shown on the public menu item card."
            />
          </div>

          <div className="xl:col-span-2">
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Short item description..."
              rows={4}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
            />
          </div>

          <div className="xl:col-span-2">
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <input
                type="checkbox"
                checked={form.is_available}
                onChange={(e) => updateField("is_available", e.target.checked)}
              />
              <span className="text-sm font-semibold text-slate-700">
                Available for ordering
              </span>
            </label>
          </div>

          <div className="xl:col-span-2 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={
                submitting ||
                (isFoodItem && !hasCategories) ||
                (editingId && form.category_id && !selectedCategoryExists)
              }
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting
                ? editingId
                  ? "Updating..."
                  : "Creating..."
                : editingId
                ? "Update Item"
                : "Create Item"}
            </button>

            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              >
                Cancel Edit
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">Current Items</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review and manage your current restaurant items.
            </p>
          </div>

          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {items.length} items
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">No items yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              {hasCategories
                ? "Create your first item to start building your menu."
                : "Create categories first, then come back here to add items."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {items.map((item) => {
              const image = getItemImage(item);
              const isAvailable = Boolean(
                item.is_available ?? item.available ?? true
              );
              const categoryName =
                item.category?.name ||
                item.category_name ||
                categories.find(
                  (category) => String(category.id) === String(item.category_id)
                )?.name ||
                "Category";
              const brandName =
                item.brand?.name ||
                brands.find((brand) => String(brand.id) === String(item.brand_id))?.name ||
                "";
              const marketplaceCategoryName =
                item.marketplaceCategory?.path ||
                item.marketplace_category?.path ||
                marketplaceCategories.find(
                  (category) =>
                    String(category.id) === String(item.marketplace_category_id)
                )?.path ||
                "";

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col gap-4 p-4 sm:flex-row">
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#fef2f2] to-[#f8fafc] sm:w-32">
                      {image ? (
                        <img
                          src={image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_top,#fff5f5,transparent_70%)] text-slate-400">
                          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm">
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                              className="h-4 w-4"
                            >
                              <rect
                                x="3.5"
                                y="5"
                                width="17"
                                height="14"
                                rx="2.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              />
                              <path
                                d="M7.5 15.5l3.1-3.1a1 1 0 0 1 1.4 0l1.6 1.6 2.4-2.4a1 1 0 0 1 1.4 0l1.5 1.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <circle cx="9" cy="9" r="1.1" fill="currentColor" />
                            </svg>
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
                            Ready for image
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg font-black text-slate-900">
                          {item.name}
                        </h3>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            isAvailable
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {isAvailable ? "Available" : "Unavailable"}
                        </span>

                        {/* Batch C: item_kind badge — only meaningful for hybrid shops */}
                        {isHybridMode(businessMode) ? (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              (item.item_kind ?? "food") === "food"
                                ? "bg-orange-100 text-orange-700"
                                : "bg-violet-100 text-violet-700"
                            }`}
                          >
                            {(item.item_kind ?? "food") === "food" ? "Food" : "Store product"}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                        {item.description || "No description provided."}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          {categoryName}
                        </span>

                        {brandName ? (
                          <span className="rounded-full border border-cyan-200 bg-white px-3 py-1 text-xs font-semibold text-cyan-700">
                            {brandName}
                          </span>
                        ) : null}

                        {marketplaceCategoryName ? (
                          <span className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-700">
                            {marketplaceCategoryName}
                          </span>
                        ) : null}

                        <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">
                          {formatMoney(item.price)}
                        </span>

                        {item.barcode ? (
                          <span
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-tight text-slate-500"
                            title="Barcode"
                          >
                            {String(item.barcode).trim()}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEditItem(item)}
                          className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTargetItemId(item.id)}
                          disabled={deletingId === item.id}
                          className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {deletingId === item.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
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
