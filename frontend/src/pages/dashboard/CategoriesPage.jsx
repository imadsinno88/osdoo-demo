import { useEffect, useMemo, useState } from "react";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../services/categoryService";
import ImageUploadField from "../../components/ImageUploadField";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }

  return err?.response?.data?.message || err?.message || fallback;
}

function getItemsCount(category) {
  const raw = category?.items_count;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteTargetCategory, setDeleteTargetCategory] = useState(null);

  async function load() {
    try {
      setLoading(true);
      setError("");
      const data = await getCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to load categories."));
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function resetForm() {
    setName("");
    setImage("");
    setEditingId(null);
  }

  function startEdit(category) {
    setEditingId(category.id);
    setName(category.name || "");
    setImage(category.image || "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      if (editingId) {
        await updateCategory(editingId, { name, image });
        setSuccess("Category updated successfully.");
      } else {
        await createCategory({ name, image });
        setSuccess("Category created successfully.");
      }

      resetForm();
      await load();
    } catch (err) {
      console.error(err);
      setError(
        normalizeErrorMessage(
          err,
          editingId ? "Failed to update category." : "Failed to create category."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(category) {
    const itemsCount = getItemsCount(category);

    if (itemsCount > 0) {
      setError("Cannot delete category with existing items.");
      setSuccess("");
      return;
    }

    try {
      setDeletingId(category.id);
      setError("");
      setSuccess("");

      await deleteCategory(category.id);

      if (editingId === category.id) {
        resetForm();
      }

      setSuccess("Category deleted successfully.");
      await load();
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to delete category."));
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const total = categories.length;
    const active = categories.filter((category) =>
      Boolean(category.is_active ?? true)
    ).length;
    const inactive = total - active;
    const used = categories.filter((category) => getItemsCount(category) > 0).length;

    return {
      total,
      active,
      inactive,
      used,
    };
  }, [categories]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
        open={Boolean(deleteTargetCategory)}
        title="Delete category"
        message={
          deleteTargetCategory
            ? `Delete "${deleteTargetCategory.name}"?`
            : ""
        }
        confirmLabel="Delete"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetCategory(null)}
        onConfirm={async () => {
          if (!deleteTargetCategory) return;
          await handleDelete(deleteTargetCategory);
          setDeleteTargetCategory(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Menu Structure
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Categories
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Build a cleaner menu structure for your restaurant with premium
          category management that matches your dashboard brand.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Categories
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {stats.total}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {stats.active}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-sky-500">
            Inactive
          </div>
          <div className="mt-3 text-3xl font-extrabold text-sky-600">
            {stats.inactive}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Used By Items
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {stats.used}
          </div>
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

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-black text-slate-900">
            {editingId ? "Edit Category" : "Create New Category"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Keep your menu clean and structured with organized category names.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Category name
            </label>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
                setSuccess("");
              }}
              placeholder="e.g. Burgers"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              required
            />
          </div>

          <ImageUploadField
            label="Category Image"
            value={image}
            folder="categories"
            onChange={(url) => {
              setImage(url);
              setError("");
              setSuccess("");
            }}
            helper="Shown anywhere this category needs a visual cue."
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting
                ? editingId
                  ? "Updating..."
                  : "Creating..."
                : editingId
                ? "Update Category"
                : "Create Category"}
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
            <h2 className="text-xl font-black text-slate-900">
              Current Categories
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review, update, and manage your menu categories.
            </p>
          </div>

          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {categories.length} categories
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">
              No categories yet
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Create your first category to organize your restaurant menu.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {categories.map((category) => {
              const isActive = Boolean(category.is_active ?? true);
              const itemsCount = getItemsCount(category);
              const isUsed = itemsCount > 0;
              const isDeleting = deletingId === category.id;
              const categoryImage = category.image || "";

              return (
                <div
                  key={category.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 gap-4">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        {categoryImage ? (
                          <img
                            src={categoryImage}
                            alt={category.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-slate-100 text-lg font-black text-slate-400">
                            {String(category.name || "C").charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg font-black text-slate-900">
                          {category.name}
                        </h3>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            isActive
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            isUsed
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {isUsed
                            ? `Used by ${itemsCount} item${itemsCount > 1 ? "s" : ""}`
                            : "Empty"}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          ID #{category.id}
                        </span>

                        {isUsed ? (
                          <span className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-semibold text-amber-700">
                            Delete locked
                          </span>
                        ) : null}
                      </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetCategory(category)}
                        disabled={isDeleting || isUsed}
                        className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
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

