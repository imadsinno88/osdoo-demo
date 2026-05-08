import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getItems } from "../../services/itemService";
import { getMarketplaceCategories } from "../../services/marketplaceCategoryService";
import {
  createStoreSection,
  deleteStoreSection,
  getStoreSections,
  updateStoreSection,
} from "../../services/storeSectionService";
import { getStoredRestaurant } from "../../utils/authStorage";
import { normalizeMediaUrl } from "../../utils/mediaUrl";
import {
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../../utils/businessMode";
import { featureLimit } from "../../utils/planAccess";

const TYPE_OPTIONS = [
  { value: "items", label: "Items row" },
  { value: "category", label: "Category spotlight" },
  { value: "mixed", label: "Mixed picks" },
];

const SOURCE_OPTIONS = [
  { value: "manual", label: "Manual items" },
  { value: "category", label: "Marketplace category" },
  { value: "auto", label: "Auto latest items" },
];

const LAYOUT_OPTIONS = [
  { value: "horizontal", label: "Horizontal scroll" },
  { value: "grid", label: "Grid" },
];

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  type: "items",
  source_type: "manual",
  marketplace_category_id: "",
  item_ids: [],
  is_active: true,
  sort_order: 0,
  items_limit: "",
  layout: "horizontal",
};

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;
  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }
  return err?.response?.data?.message || err?.message || fallback;
}

function getItemImage(item) {
  return normalizeMediaUrl(item?.image || item?.image_url || null);
}

function PreviewThumb({ item }) {
  const image = getItemImage(item);

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
        {image ? (
          <img src={image} alt={item?.name || "Item"} className="h-full w-full object-cover" />
        ) : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5 text-slate-400">
            <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="9" cy="9" r="1.4" fill="currentColor" />
            <path
              d="m7 16 3.2-3.2a1 1 0 0 1 1.4 0l1.3 1.3a1 1 0 0 0 1.4 0L17 11.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-slate-900">{item?.name || "Item"}</p>
        <p className="truncate text-[11px] text-slate-500">
          {item?.marketplace_category_name || item?.marketplace_category?.name || "No marketplace category"}
        </p>
      </div>
    </div>
  );
}

export default function StoreSectionsPage() {
  const restaurant = getStoredRestaurant();
  const businessMode = resolveBusinessMode(restaurant?.business_mode);
  const isAllowed = isRetailBusinessMode(businessMode) || isHybridMode(businessMode);
  const sectionLimit = featureLimit(restaurant, "max_store_sections");

  const [sections, setSections] = useState([]);
  const [items, setItems] = useState([]);
  const [flatCategories, setFlatCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [itemSearch, setItemSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    if (!isAllowed) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [sectionsData, categoriesData, itemsData] = await Promise.all([
          getStoreSections(),
          getMarketplaceCategories().catch(() => ({ flatCategories: [] })),
          getItems().catch(() => []),
        ]);

        if (cancelled) return;

        setSections(Array.isArray(sectionsData) ? sectionsData : []);
        setFlatCategories(Array.isArray(categoriesData?.flatCategories) ? categoriesData.flatCategories : []);
        setItems(Array.isArray(itemsData) ? itemsData : []);
      } catch (err) {
        if (!cancelled) {
          setError(normalizeErrorMessage(err, "Failed to load homepage sections."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [isAllowed]);

  const itemMap = useMemo(() => {
    const map = new Map();
    items.forEach((item) => map.set(Number(item.id), item));
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = itemSearch.trim().toLowerCase();
    if (!query) return items;

    return items.filter((item) => {
      const haystack = [
        item?.name,
        item?.marketplace_category?.name,
        item?.marketplace_category_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [itemSearch, items]);

  const selectedItems = useMemo(
    () =>
      form.item_ids
        .map((id) => itemMap.get(Number(id)))
        .filter(Boolean),
    [form.item_ids, itemMap]
  );

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setItemSearch("");
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(section) {
    setEditingId(section.id);
    setForm({
      title: section.title || "",
      subtitle: section.subtitle || "",
      type: section.type || "items",
      source_type: section.source_type || "manual",
      marketplace_category_id: section.marketplace_category_id ?? "",
      item_ids: Array.isArray(section.item_ids) ? section.item_ids.map((id) => Number(id)) : [],
      is_active: Boolean(section.is_active),
      sort_order: section.sort_order ?? 0,
      items_limit: section.items_limit ?? "",
      layout: section.layout || "horizontal",
    });
    setItemSearch("");
    setFormError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
    setItemSearch("");
  }

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleItem(itemId) {
    const numericId = Number(itemId);
    setForm((prev) => ({
      ...prev,
      item_ids: prev.item_ids.includes(numericId)
        ? prev.item_ids.filter((id) => id !== numericId)
        : [...prev.item_ids, numericId],
    }));
  }

  async function refreshSections() {
    const fresh = await getStoreSections();
    setSections(Array.isArray(fresh) ? fresh : []);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!editingId && createBlockedByPlan) {
      setFormError("Your plan limit for homepage sections has been reached.");
      return;
    }
    setSaving(true);
    setFormError(null);

    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      type: form.type,
      source_type: form.source_type,
      marketplace_category_id: form.marketplace_category_id || null,
      item_ids: form.source_type === "manual" ? form.item_ids : [],
      is_active: form.is_active,
      sort_order: Number(form.sort_order) || 0,
      items_limit: form.items_limit !== "" ? Number(form.items_limit) : null,
      layout: form.layout,
    };

    try {
      if (editingId) {
        await updateStoreSection(editingId, payload);
      } else {
        await createStoreSection(payload);
      }

      await refreshSections();
      closeForm();
    } catch (err) {
      setFormError(normalizeErrorMessage(err, "Failed to save section."));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(section) {
    try {
      await updateStoreSection(section.id, {
        title: section.title,
        subtitle: section.subtitle || null,
        type: section.type,
        source_type: section.source_type,
        marketplace_category_id: section.marketplace_category_id ?? null,
        item_ids: Array.isArray(section.item_ids) ? section.item_ids : [],
        is_active: !section.is_active,
        sort_order: section.sort_order ?? 0,
        items_limit: section.items_limit ?? null,
        layout: section.layout || "horizontal",
      });
      await refreshSections();
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to update section visibility."));
    }
  }

  async function handleDelete(id) {
    try {
      await deleteStoreSection(id);
      await refreshSections();
    } catch (err) {
      setError(normalizeErrorMessage(err, "Failed to delete section."));
    } finally {
      setConfirmDelete(null);
    }
  }

  const needsCategory = form.source_type === "category";
  const usesManualItems = form.source_type === "manual";
  const createBlockedByPlan = sectionLimit !== null && sections.length >= sectionLimit;

  if (!isAllowed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-6 text-sm font-semibold text-amber-800">
          Homepage sections are only available for grocery, store, and hybrid businesses.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-3 py-6 sm:px-4 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--color-primary)]">
            Storefront
          </p>
          <h1 className="mt-0.5 text-2xl font-black text-slate-900">Homepage Sections</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Build NokNok-style homepage blocks like Most Popular, Fresh Deals, and Recommended using
            manual picks, marketplace categories, or automatic latest items.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={createBlockedByPlan}
          className="shrink-0 rounded-2xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:opacity-90"
        >
          + New section
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {sectionLimit !== null ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Homepage sections used: <span className="font-bold">{sections.length} / {sectionLimit}</span>
          {createBlockedByPlan
            ? ". Your plan limit has been reached. Existing sections can still be edited or deleted."
            : "."}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-10 text-sm font-semibold text-slate-500 shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-[var(--color-primary)]" />
          Loading homepage sections…
        </div>
      ) : sections.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center shadow-sm">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-6 w-6">
              <rect x="4" y="5" width="16" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <rect x="4" y="11" width="16" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <rect x="4" y="17" width="16" height="2" rx="1" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
          <p className="text-base font-bold text-slate-700">No homepage blocks yet</p>
          <p className="max-w-sm text-sm text-slate-500">
            Create your first section to control what shoppers see under your marketplace categories.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-1 rounded-2xl bg-[var(--color-primary)] px-5 py-2 text-sm font-extrabold text-white shadow-sm transition hover:opacity-90"
          >
            Create section
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((section) => (
            <div
              key={section.id}
              className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-black text-slate-900">{section.title}</h2>
                    {!section.is_active ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Hidden
                      </span>
                    ) : null}
                    <span className="rounded-full bg-[var(--color-primary)]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
                      {section.source_type}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      {section.type}
                    </span>
                  </div>
                  {section.subtitle ? (
                    <p className="mt-1 text-sm font-medium text-slate-500">{section.subtitle}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-slate-500">
                    {section.marketplace_category_name
                      ? `${section.marketplace_category_name} · `
                      : ""}
                    {section.layout} layout
                    {section.items_limit ? ` · max ${section.items_limit} items` : ""}
                    {` · order ${section.sort_order}`}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(section)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      section.is_active
                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {section.is_active ? "Active" : "Inactive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(section)}
                    className="rounded-2xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(section)}
                    className="rounded-2xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Preview items
                </p>
                {Array.isArray(section.preview_items) && section.preview_items.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {section.preview_items.map((item) => (
                      <PreviewThumb key={`${section.id}-${item.id}`} item={item} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm font-medium text-slate-500">
                    No preview items yet for this section.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-5">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeForm} aria-hidden="true" />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingId ? "Edit homepage section" : "New homepage section"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Mix manual picks, marketplace categories, and auto-filled product rows.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                {formError ? (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {formError}
                  </div>
                ) : null}

                <div className="space-y-5">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Section title <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => setField("title", e.target.value)}
                        required
                        placeholder="Most Popular"
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Subtitle</label>
                      <input
                        type="text"
                        value={form.subtitle}
                        onChange={(e) => setField("subtitle", e.target.value)}
                        placeholder="Fast-moving customer favorites"
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Section type</label>
                      <select
                        value={form.type}
                        onChange={(e) => setField("type", e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      >
                        {TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Source</label>
                      <select
                        value={form.source_type}
                        onChange={(e) => setField("source_type", e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      >
                        {SOURCE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Layout</label>
                      <select
                        value={form.layout}
                        onChange={(e) => setField("layout", e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      >
                        {LAYOUT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Sort order</label>
                      <input
                        type="number"
                        min="0"
                        value={form.sort_order}
                        onChange={(e) => setField("sort_order", e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Marketplace category{needsCategory ? " *" : ""}
                      </label>
                      <select
                        value={form.marketplace_category_id}
                        onChange={(e) => setField("marketplace_category_id", e.target.value)}
                        required={needsCategory}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      >
                        <option value="">— None —</option>
                        {flatCategories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.path || category.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Max items</label>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        value={form.items_limit}
                        onChange={(e) => setField("items_limit", e.target.value)}
                        placeholder="12"
                        className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div
                      role="checkbox"
                      aria-checked={form.is_active}
                      tabIndex={0}
                      onClick={() => setField("is_active", !form.is_active)}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          setField("is_active", !form.is_active);
                        }
                      }}
                      className={`relative h-6 w-11 rounded-full transition ${
                        form.is_active ? "bg-[var(--color-primary)]" : "bg-slate-200"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                          form.is_active ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </div>
                    <span className="text-sm font-semibold text-slate-700">Visible on storefront</span>
                  </label>

                  {usesManualItems ? (
                    <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <p className="text-sm font-black text-slate-900">Manual item selection</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Pick the exact products to show in this homepage block.
                          </p>
                        </div>
                        <div className="w-full sm:w-72">
                          <input
                            type="search"
                            value={itemSearch}
                            onChange={(e) => setItemSearch(e.target.value)}
                            placeholder="Search items"
                            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[var(--color-primary)]"
                          />
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr,0.8fr]">
                        <div className="max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2">
                          {filteredItems.length === 0 ? (
                            <div className="px-3 py-6 text-center text-sm text-slate-500">
                              No items match that search.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {filteredItems.map((item) => {
                                const checked = form.item_ids.includes(Number(item.id));
                                return (
                                  <label
                                    key={item.id}
                                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 transition ${
                                      checked
                                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5"
                                        : "border-slate-200 bg-white hover:border-slate-300"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleItem(item.id)}
                                      className="h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)]"
                                    />
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
                                      {getItemImage(item) ? (
                                        <img
                                          src={getItemImage(item)}
                                          alt={item.name}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5 text-slate-400">
                                          <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.5" />
                                          <path
                                            d="m7 16 3.2-3.2a1 1 0 0 1 1.4 0l1.3 1.3a1 1 0 0 0 1.4 0L17 11.5"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          />
                                        </svg>
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                                      <p className="truncate text-[11px] text-slate-500">
                                        {item.marketplace_category?.name || "No marketplace category"}
                                      </p>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-black text-slate-900">Selected items</p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              {selectedItems.length}
                            </span>
                          </div>
                          <div className="mt-3 space-y-2">
                            {selectedItems.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
                                Choose products from the list to build this section.
                              </div>
                            ) : (
                              selectedItems.map((item) => <PreviewThumb key={`selected-${item.id}`} item={item} />)
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="border-t border-slate-200 bg-white px-5 py-4 sm:px-6">
                <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 rounded-2xl border border-slate-200 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || (!editingId && createBlockedByPlan)}
                  className="flex-1 rounded-2xl bg-[var(--color-primary)] py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
                >
                  {saving ? "Saving…" : editingId ? "Save changes" : "Create section"}
                </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete section?"
        message={`"${confirmDelete?.title}" will be removed from your storefront homepage.`}
        confirmLabel="Delete"
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
