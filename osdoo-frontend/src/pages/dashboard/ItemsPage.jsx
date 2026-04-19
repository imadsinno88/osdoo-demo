import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import ImageUploadField from "../../components/ImageUploadField";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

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

  if (
    String(image).startsWith("http://") ||
    String(image).startsWith("https://")
  ) {
    return image;
  }

  return `http://127.0.0.1:8000/storage/${image}`;
}

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    category_id: "",
    name: "",
    description: "",
    price: "",
    image: "",
    is_available: true,
  });

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [itemsRes, categoriesRes] = await Promise.all([
        api.get("/items"),
        api.get("/categories"),
      ]);

      setItems(normalizeItemsResponse(itemsRes.data));
      setCategories(normalizeCategoriesResponse(categoriesRes.data));
    } catch (err) {
      console.error("Failed to load items page data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load items data."
      );
      setItems([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const hasCategories = categories.length > 0;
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

  function resetForm() {
    setEditingId(null);
    setForm({
      category_id: "",
      name: "",
      description: "",
      price: "",
      image: "",
      is_available: true,
    });
  }

  function startEditItem(item) {
    setEditingId(item.id);
    setForm({
      category_id: String(item.category_id ?? ""),
      name: item.name || "",
      description: item.description || "",
      price: item.price ?? "",
      image: item.image || "",
      is_available: Boolean(item.is_available ?? item.available ?? true),
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleCreateOrUpdateItem(e) {
    e.preventDefault();

    if (!hasCategories) {
      setError("Create at least one category before adding items.");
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

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const formData = new FormData();
      formData.append("category_id", String(Number(form.category_id)));
      formData.append("name", form.name);
      formData.append("description", form.description || "");
      formData.append("price", String(Number(form.price || 0)));
      formData.append("is_available", form.is_available ? "1" : "0");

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
    const confirmed = window.confirm(
      "Are you sure you want to delete this item?"
    );

    if (!confirmed) return;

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
    };
  }, [items, categories]);

  const imagePreview = getItemImage({ image: form.image });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-[32px] bg-white" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 xl:grid-cols-5">
          <div className="h-28 animate-pulse rounded-[28px] bg-white" />
          <div className="h-28 animate-pulse rounded-[28px] bg-white" />
          <div className="h-28 animate-pulse rounded-[28px] bg-white" />
          <div className="h-28 animate-pulse rounded-[28px] bg-white" />
          <div className="h-28 animate-pulse rounded-[28px] bg-white" />
        </div>
        <div className="h-[420px] animate-pulse rounded-[28px] bg-white" />
        <div className="h-[320px] animate-pulse rounded-[28px] bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
          Menu Management
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Items</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Create, organize, and manage your restaurant items with a cleaner
          premium dashboard experience.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Items
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {stats.total}
          </div>
        </div>

        <div className="rounded-[28px] border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Available
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {stats.available}
          </div>
        </div>

        <div className="rounded-[28px] border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Unavailable
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {stats.unavailable}
          </div>
        </div>

        <div className="rounded-[28px] border border-cyan-200 bg-gradient-to-br from-cyan-50 to-blue-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
            Total Value
          </div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">
            {formatMoney(stats.priced)}
          </div>
        </div>

        <div className="rounded-[28px] border border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">
            Categories Ready
          </div>
          <div className="mt-3 text-3xl font-extrabold text-violet-600">
            {stats.categories}
          </div>
        </div>
      </div>

      {!hasCategories ? (
        <div className="rounded-[28px] border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                No categories available yet
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                You need at least one category before creating items.
              </p>
            </div>

            <span className="inline-flex w-fit items-center justify-center rounded-2xl border border-amber-200 bg-white px-4 py-2 text-sm font-bold text-amber-700">
              Create categories first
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

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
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
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Category
            </label>
            <select
              value={form.category_id}
              onChange={(e) => updateField("category_id", e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-70"
              required
              disabled={!hasCategories}
            >
              <option value="">
                {hasCategories ? "Select category" : "No categories available"}
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Item name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g. Lebanese Burger"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              required
            />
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
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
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
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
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
                !hasCategories ||
                (editingId && form.category_id && !selectedCategoryExists)
              }
              className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90] disabled:cursor-not-allowed disabled:opacity-70"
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

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">Current Items</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review and manage your current restaurant items.
            </p>
          </div>

          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
            {items.length} items
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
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

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-[24px] border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col gap-4 p-4 sm:flex-row">
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#ecfeff] to-[#f8fafc] sm:w-32">
                      {image ? (
                        <img
                          src={image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-bold text-slate-400">
                          No Image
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
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                        {item.description || "No description provided."}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          {categoryName}
                        </span>

                        <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">
                          {formatMoney(item.price)}
                        </span>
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
                          onClick={() => handleDeleteItem(item.id)}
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
