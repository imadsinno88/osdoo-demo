import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import {
  createMarketplaceCategory,
  createAdminMarketplaceCategory,
  deleteMarketplaceCategory,
  deleteAdminMarketplaceCategory,
  getMarketplaceCategories,
  getAdminMarketplaceCategories,
  updateMarketplaceCategory,
  updateAdminMarketplaceCategory,
} from "../../services/marketplaceCategoryService";
import { getStoredRestaurant, getStoredUser } from "../../utils/authStorage";
import { BUSINESS_MODES, resolveBusinessMode } from "../../utils/businessMode";
import { featureLimit } from "../../utils/planAccess";

const IMAGE_ACCEPT = "image/png,image/jpeg,image/jpg,image/webp";

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }

  return err?.response?.data?.message || err?.message || fallback;
}

function flattenTree(nodes, acc = []) {
  nodes.forEach((node) => {
    acc.push(node);
    if (Array.isArray(node?.children) && node.children.length > 0) {
      flattenTree(node.children, acc);
    }
  });

  return acc;
}

function normalizeRole(role) {
  return String(role || "").toLowerCase().replace(/-/g, "_");
}

function isMarketplaceOwnerMode(mode) {
  return [
    BUSINESS_MODES.GROCERY,
    BUSINESS_MODES.STORE,
    BUSINESS_MODES.HYBRID,
  ].includes(mode);
}

function CategoryThumb({ src, alt }) {
  if (!src) {
    return (
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 via-white to-slate-50 text-slate-500 shadow-sm">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 shadow-inner ring-1 ring-slate-200">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <path
              d="M5 7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 16.5v-9Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="9" cy="10" r="1.3" fill="currentColor" />
            <path
              d="m7.5 16 3.2-3.2a1 1 0 0 1 1.4 0l1.3 1.3a1 1 0 0 0 1.4 0L16.5 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className="h-16 w-16 rounded-2xl border border-slate-200 bg-white object-cover shadow-sm"
    />
  );
}

function TreeRow({ category, onEdit, onDelete, canManageCategory, showScopeBadge }) {
  const depth = Number(category?.depth || 0);
  const itemsCount = Number(category?.items_count || 0);
  const childrenCount = Array.isArray(category?.children) ? category.children.length : 0;
  const canManage = canManageCategory(category);
  const hasImage = Boolean(category?.image_url || category?.image);

  return (
    <>
      <div
        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
        style={{ marginLeft: `${depth * 18}px` }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <CategoryThumb src={category.image_url || category.image} alt={category.name} />

            <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-lg font-black text-slate-900">
                {category.name}
              </h3>
              {showScopeBadge ? (
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  {category.restaurant_id ? "Custom" : "Global"}
                </span>
              ) : null}
              {category.uses_image_override ? (
                <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
                  Store image override
                </span>
              ) : null}
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  category.is_active
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {category.is_active ? "Active" : "Inactive"}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                {category.path}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                {itemsCount} linked item{itemsCount === 1 ? "" : "s"}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                {childrenCount} child{childrenCount === 1 ? "" : "ren"}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                Sort {Number(category.sort_order ?? 0)}
              </span>
            </div>
          </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(category)}
                  className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                >
                  {hasImage ? "Edit" : "Add Image"}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(category)}
                  className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100"
                >
                  Delete
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {Array.isArray(category?.children)
        ? category.children.map((child) => (
            <TreeRow
              key={child.id}
              category={child}
              onEdit={onEdit}
              onDelete={onDelete}
              canManageCategory={canManageCategory}
              showScopeBadge={showScopeBadge}
            />
          ))
        : null}
    </>
  );
}

export default function AdminMarketplaceCategoriesPage() {
  const user = getStoredUser();
  const restaurant = getStoredRestaurant();
  const role = normalizeRole(user?.role);
  const isAdmin = role === "admin" || role === "super_admin";
  const businessMode = resolveBusinessMode(restaurant?.business_mode);
  const ownerCanManage = isMarketplaceOwnerMode(businessMode);
  const canManagePage = isAdmin || ownerCanManage;
  const currentRestaurantId = Number(restaurant?.id || user?.restaurant_id || 0) || null;
  const marketplaceCategoryLimit = isAdmin
    ? null
    : featureLimit(restaurant, "max_marketplace_categories");

  const [tree, setTree] = useState([]);
  const [flatCategories, setFlatCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    name: "",
    parent_id: "",
    sort_order: "0",
    is_active: true,
    remove_image: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const canManageCategory = useMemo(
    () => (category) =>
      isAdmin ||
      Boolean(category?.is_global) ||
      Number(category?.restaurant_id || 0) === Number(currentRestaurantId || 0),
    [currentRestaurantId, isAdmin]
  );

  async function load() {
    if (!canManagePage) {
      setTree([]);
      setFlatCategories([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const data = isAdmin
        ? await getAdminMarketplaceCategories()
        : await getMarketplaceCategories();
      setTree(Array.isArray(data?.categories) ? data.categories : []);
      setFlatCategories(
        Array.isArray(data?.flatCategories)
          ? data.flatCategories
          : flattenTree(Array.isArray(data?.categories) ? data.categories : [])
      );
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to load marketplace categories."));
      setTree([]);
      setFlatCategories([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [canManagePage, isAdmin]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError("");
    setSuccess("");
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      name: "",
      parent_id: "",
      sort_order: "0",
      is_active: true,
      remove_image: false,
    });
    setImageFile(null);
    setImagePreview("");
  }

  function startEdit(category) {
    if (!canManageCategory(category)) {
      return;
    }

    setEditingId(category.id);
    setForm({
      name: category.name || "",
      parent_id: category.parent_id ? String(category.parent_id) : "",
      sort_order: String(category.sort_order ?? 0),
      is_active: Boolean(category.is_active ?? true),
      remove_image: false,
    });
    setImageFile(null);
    setImagePreview(category.image_url || category.image || "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0] || null;

    setImageFile(file);
    setForm((prev) => ({ ...prev, remove_image: false }));

    setImagePreview((prev) => {
      if (prev && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }
      return file ? URL.createObjectURL(file) : "";
    });
  }

  function clearImageSelection() {
    setImageFile(null);
    setImagePreview((prev) => {
      if (prev && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }
      return "";
    });
    setForm((prev) => ({ ...prev, remove_image: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!editingId && createBlockedByPlan) {
      setError("Your plan limit for marketplace categories has been reached.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const payload = {
        name: form.name,
        parent_id: form.parent_id ? Number(form.parent_id) : null,
        sort_order: Number(form.sort_order || 0),
        is_active: Boolean(form.is_active),
        remove_image: Boolean(form.remove_image),
      };

      if (imageFile) {
        payload.image = imageFile;
      }

      if (editingId) {
        const editingCategory = flatCategories.find((category) => category.id === editingId);
        if (!editingCategory || !canManageCategory(editingCategory)) {
          setError("You do not have permission to edit this marketplace category.");
          return;
        }

        if (isAdmin) {
          await updateAdminMarketplaceCategory(editingId, payload);
        } else {
          await updateMarketplaceCategory(editingId, payload);
        }
        setSuccess("Marketplace category updated successfully.");
      } else {
        if (isAdmin) {
          await createAdminMarketplaceCategory(payload);
        } else {
          await createMarketplaceCategory(payload);
        }
        setSuccess("Marketplace category created successfully.");
      }

      resetForm();
      await load();
    } catch (err) {
      console.error(err);
      setError(
        normalizeErrorMessage(
          err,
          editingId
            ? "Failed to update marketplace category."
            : "Failed to create marketplace category."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(category) {
    try {
      setDeletingId(category.id);
      setError("");
      setSuccess("");
      if (!canManageCategory(category)) {
        setError("You do not have permission to delete this marketplace category.");
        return;
      }

      if (isAdmin) {
        await deleteAdminMarketplaceCategory(category.id);
      } else {
        await deleteMarketplaceCategory(category.id);
      }
      setSuccess("Marketplace category deleted successfully.");

      if (editingId === category.id) {
        resetForm();
      }

      await load();
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to delete marketplace category."));
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const total = flatCategories.length;
    const active = flatCategories.filter((category) => Boolean(category.is_active)).length;
    const roots = flatCategories.filter((category) => Number(category.depth || 0) === 0).length;
    const linked = flatCategories.filter((category) => Number(category.items_count || 0) > 0).length;

    return { total, active, roots, linked };
  }, [flatCategories]);

  const ownerCustomCategoryCount = useMemo(
    () =>
      flatCategories.filter(
        (category) => !category?.is_global && Number(category?.restaurant_id || 0) === Number(currentRestaurantId || 0)
      ).length,
    [currentRestaurantId, flatCategories]
  );

  const createBlockedByPlan =
    !isAdmin &&
    marketplaceCategoryLimit !== null &&
    ownerCustomCategoryCount >= marketplaceCategoryLimit;

  const parentOptions = useMemo(() => {
    const editingCategory = flatCategories.find(
      (category) => Number(category.id) === Number(editingId)
    );

    return flatCategories.filter((category) => {
      if (category.id === editingId) {
        return false;
      }

      if (editingCategory?.is_global) {
        return Boolean(category?.is_global);
      }

      return true;
    });
  }, [editingId, flatCategories]);

  const pageTitle = isAdmin ? "Marketplace Categories" : "Store Categories";
  const pageEyebrow = isAdmin ? "Marketplace Taxonomy" : "Store Taxonomy";
  const pageDescription = isAdmin
    ? "Manage the shared grocery and retail hierarchy without touching restaurant menu categories."
    : "Manage the shared grocery/store hierarchy and your store-specific marketplace categories without touching restaurant menu categories.";
  const treeDescription = isAdmin
    ? "Global taxonomy shared with grocery, store, and hybrid businesses."
    : "Shared seeded categories and your store-specific categories are both manageable here for grocery, store, and hybrid businesses.";
  const emptyDescription = isAdmin
    ? "Create your first global category to power grocery and store browsing."
    : "No marketplace categories were found for this store yet. Create one or start by updating the shared marketplace hierarchy.";

  if (!canManagePage) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Marketplace Taxonomy
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Marketplace Categories
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          This page is available only for grocery, store, and hybrid accounts. Restaurant menu categories stay managed from the regular Categories page.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
        </div>
        <div className="h-[260px] animate-pulse rounded-2xl bg-white" />
        <div className="h-[320px] animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete marketplace category"
        message={deleteTarget ? `Delete "${deleteTarget.name}"?` : ""}
        confirmLabel="Delete"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await handleDelete(deleteTarget);
          setDeleteTarget(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          {pageEyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          {pageTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          {pageDescription}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Categories</div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">Active</div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">{stats.active}</div>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">Root Categories</div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">{stats.roots}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">Linked To Products</div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">{stats.linked}</div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {!isAdmin && marketplaceCategoryLimit !== null ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Marketplace categories used:{" "}
          <span className="font-bold">
            {ownerCustomCategoryCount} / {marketplaceCategoryLimit}
          </span>
          {createBlockedByPlan
            ? ". Your plan limit has been reached. You can still edit or delete existing categories."
            : "."}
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
            {editingId ? "Edit Marketplace Category" : "Create Marketplace Category"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Build unlimited nesting with one parent selector and a display order. Use Edit or Add Image on an existing category to upload or replace its image without recreating it. Shared global categories can now use a store-only image override.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Category name</label>
            <input
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              placeholder="e.g. Grocery"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Parent category</label>
            <select
              value={form.parent_id}
              onChange={(event) => updateField("parent_id", event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
            >
              <option value="">Top level</option>
              {parentOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {`${"— ".repeat(Number(category.depth || 0))}${category.name}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Category image</label>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <CategoryThumb
                  src={form.remove_image ? "" : imagePreview}
                  alt={form.name || "Marketplace category"}
                />
                <div className="flex-1 space-y-3">
                  <input
                    type="file"
                    accept={IMAGE_ACCEPT}
                    onChange={handleImageChange}
                    className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-red-50 file:px-4 file:py-2 file:text-sm file:font-bold file:text-red-700 hover:file:bg-red-100"
                  />
                  <p className="text-xs text-slate-500">
                    Upload a JPG, PNG, or WEBP image up to 5 MB. Saving a custom category updates that category directly. Saving a shared global category keeps the global image intact and stores this image only for your current store.
                  </p>
                  {Boolean(imagePreview) && !form.remove_image ? (
                    <button
                      type="button"
                      onClick={clearImageSelection}
                      className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      Remove image
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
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
              <span className="text-sm font-semibold text-slate-700">Active category</span>
            </label>
          </div>

          <div className="xl:col-span-2 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={submitting || (!editingId && createBlockedByPlan)}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting
                ? editingId
                  ? "Updating..."
                  : "Creating..."
                : editingId
                ? "Update Marketplace Category"
                : "Create Marketplace Category"}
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
            <h2 className="text-xl font-black text-slate-900">Current Marketplace Categories</h2>
            <p className="mt-1 text-sm text-slate-500">
              {treeDescription}
            </p>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {flatCategories.length} categories
          </span>
        </div>

        {tree.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">No marketplace categories yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              {emptyDescription}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tree.map((category) => (
              <TreeRow
                key={category.id}
                category={category}
                onEdit={startEdit}
                onDelete={setDeleteTarget}
                canManageCategory={canManageCategory}
                showScopeBadge={!isAdmin}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
