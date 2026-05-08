import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import {
  createBrand,
  deleteBrand,
  getBrands,
  updateBrand,
} from "../../services/brandService";
import {
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../../utils/businessMode";
import { getStoredRestaurant } from "../../utils/authStorage";

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }

  return err?.response?.data?.message || err?.message || fallback;
}

export default function BrandsPage() {
  const restaurant = getStoredRestaurant();
  const businessMode = resolveBusinessMode(restaurant);
  const brandsEnabled =
    isRetailBusinessMode(businessMode) || isHybridMode(businessMode);

  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteTargetBrand, setDeleteTargetBrand] = useState(null);

  async function load() {
    if (!brandsEnabled) {
      setBrands([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const data = await getBrands();
      setBrands(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to load brands."));
      setBrands([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [brandsEnabled]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setIsActive(true);
  }

  function startEdit(brand) {
    setEditingId(brand.id);
    setName(brand.name || "");
    setIsActive(Boolean(brand.is_active ?? true));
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

      const payload = {
        name,
        is_active: isActive,
      };

      if (editingId) {
        await updateBrand(editingId, payload);
        setSuccess("Brand updated successfully.");
      } else {
        await createBrand(payload);
        setSuccess("Brand created successfully.");
      }

      resetForm();
      await load();
    } catch (err) {
      console.error(err);
      setError(
        normalizeErrorMessage(
          err,
          editingId ? "Failed to update brand." : "Failed to create brand."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(brand) {
    try {
      setDeletingId(brand.id);
      setError("");
      setSuccess("");
      await deleteBrand(brand.id);

      if (editingId === brand.id) {
        resetForm();
      }

      setSuccess("Brand deleted successfully.");
      await load();
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to delete brand."));
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const total = brands.length;
    const active = brands.filter((brand) => Boolean(brand.is_active ?? true)).length;
    const inactive = total - active;
    const linked = brands.filter((brand) => Number(brand.items_count || 0) > 0).length;

    return { total, active, inactive, linked };
  }, [brands]);

  if (!brandsEnabled) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
            Catalog Management
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Brands</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
            Brands are available for grocery, store, and hybrid businesses only.
          </p>
        </div>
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
        open={Boolean(deleteTargetBrand)}
        title="Delete brand"
        message={deleteTargetBrand ? `Delete "${deleteTargetBrand.name}"?` : ""}
        confirmLabel="Delete"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetBrand(null)}
        onConfirm={async () => {
          if (!deleteTargetBrand) return;
          await handleDelete(deleteTargetBrand);
          setDeleteTargetBrand(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Catalog Management
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Brands</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Organize grocery and retail products with brand labels that owners can reuse in items and POS filters.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Brands
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">{stats.active}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-sky-500">
            Inactive
          </div>
          <div className="mt-3 text-3xl font-extrabold text-sky-600">{stats.inactive}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Linked To Items
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">{stats.linked}</div>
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
            {editingId ? "Edit Brand" : "Create New Brand"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Add reusable product brands for grocery and retail catalogs.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Brand name</label>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
                setSuccess("");
              }}
              placeholder="e.g. Nestle"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              required
            />
          </div>

          <div className="xl:self-end">
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => {
                  setIsActive(e.target.checked);
                  setError("");
                  setSuccess("");
                }}
              />
              <span className="text-sm font-semibold text-slate-700">Active brand</span>
            </label>
          </div>

          <div className="xl:col-span-2 flex flex-wrap gap-3">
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
                ? "Update Brand"
                : "Create Brand"}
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
            <h2 className="text-xl font-black text-slate-900">Current Brands</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review, update, and manage your product brands.
            </p>
          </div>

          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {brands.length} brands
          </span>
        </div>

        {brands.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">No brands yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              Create your first brand to organize retail products and POS filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {brands.map((brand) => {
              const linkedItems = Number(brand.items_count || 0);
              const active = Boolean(brand.is_active ?? true);
              const isDeleting = deletingId === brand.id;

              return (
                <div
                  key={brand.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg font-black text-slate-900">{brand.name}</h3>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          {linkedItems} linked item{linkedItems === 1 ? "" : "s"}
                        </span>
                        {brand.slug ? (
                          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                            {brand.slug}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(brand)}
                        className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetBrand(brand)}
                        disabled={isDeleting}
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
