import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getStoreSections } from "../../services/storeSectionService";
import {
  createStoreBanner,
  deleteStoreBanner,
  getStoreBanners,
  updateStoreBanner,
} from "../../services/storeBannerService";
import { getStoredRestaurant } from "../../utils/authStorage";
import {
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../../utils/businessMode";
import { featureLimit } from "../../utils/planAccess";

const IMAGE_ACCEPT = "image/png,image/jpeg,image/jpg,image/webp";

const PLACEMENT_OPTIONS = [
  { value: "homepage_top", label: "Homepage Top" },
  { value: "homepage_between_sections", label: "Homepage Between Sections" },
  { value: "category_top", label: "Category Top" },
  { value: "category_between_sections", label: "Category Between Sections" },
  { value: "section_after", label: "After Specific Section" },
];

function normalizeErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const values = Object.values(validationErrors).flat?.() || [];
    if (values[0]) return values[0];
  }

  return err?.response?.data?.message || err?.message || fallback;
}

function BannerThumb({ src, alt }) {
  if (!src) {
    return (
      <div className="flex h-20 w-28 items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 via-white to-slate-50 text-slate-500 shadow-sm">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/95 shadow-inner ring-1 ring-slate-200">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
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
      className="h-20 w-28 rounded-2xl border border-slate-200 bg-white object-cover shadow-sm"
    />
  );
}

function normalizeDateForInput(value) {
  if (!value) {
    return "";
  }

  return String(value).slice(0, 10);
}

function placementLabel(value) {
  return (
    PLACEMENT_OPTIONS.find((option) => option.value === value)?.label || value
  );
}

export default function StoreBannersPage() {
  const restaurant = getStoredRestaurant();
  const businessMode = resolveBusinessMode(restaurant);
  const bannersEnabled =
    isRetailBusinessMode(businessMode) || isHybridMode(businessMode);
  const bannerLimit = featureLimit(restaurant, "max_store_banners");

  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleteTargetBanner, setDeleteTargetBanner] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    title: "",
    placement: "homepage_top",
    store_section_id: "",
    sort_order: "0",
    is_active: true,
    starts_at: "",
    ends_at: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  async function load() {
    if (!bannersEnabled) {
      setBanners([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const [bannerData, sectionData] = await Promise.all([
        getStoreBanners(),
        getStoreSections().catch(() => []),
      ]);
      setBanners(Array.isArray(bannerData) ? bannerData : []);
      setSections(Array.isArray(sectionData) ? sectionData : []);
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to load store banners."));
      setBanners([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [bannersEnabled]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  function resetForm() {
    setEditingId(null);
    setForm({
      title: "",
      placement: "homepage_top",
      store_section_id: "",
      sort_order: "0",
      is_active: true,
      starts_at: "",
      ends_at: "",
    });
    setImageFile(null);
    setImagePreview("");
  }

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "placement" && value !== "section_after"
        ? { store_section_id: "" }
        : {}),
    }));
    setError("");
    setSuccess("");
  }

  function startEdit(banner) {
    setEditingId(banner.id);
    setForm({
      title: banner.title || "",
      placement: banner.placement || "homepage_top",
      store_section_id: banner.store_section_id ? String(banner.store_section_id) : "",
      sort_order: String(banner.sort_order ?? 0),
      is_active: Boolean(banner.is_active ?? true),
      starts_at: normalizeDateForInput(banner.starts_at),
      ends_at: normalizeDateForInput(banner.ends_at),
    });
    setImageFile(null);
    setImagePreview(banner.image_url || banner.image || "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0] || null;
    setImageFile(file);

    setImagePreview((prev) => {
      if (prev && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }

      return file ? URL.createObjectURL(file) : "";
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!editingId && !imageFile) {
      setError("Please upload a banner image.");
      return;
    }

    if (!editingId && bannerLimit !== null && banners.length >= bannerLimit) {
      setError("Your plan limit for storefront banners has been reached.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const payload = {
        title: form.title || null,
        placement: form.placement,
        store_section_id:
          form.placement === "section_after" && form.store_section_id
            ? Number(form.store_section_id)
            : null,
        sort_order: Number(form.sort_order || 0),
        is_active: Boolean(form.is_active),
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
      };

      if (imageFile) {
        payload.image = imageFile;
      }

      if (editingId) {
        await updateStoreBanner(editingId, payload);
        setSuccess("Store banner updated successfully.");
      } else {
        await createStoreBanner(payload);
        setSuccess("Store banner created successfully.");
      }

      resetForm();
      await load();
    } catch (err) {
      console.error(err);
      setError(
        normalizeErrorMessage(
          err,
          editingId
            ? "Failed to update store banner."
            : "Failed to create store banner."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(banner) {
    try {
      setDeletingId(banner.id);
      setError("");
      setSuccess("");
      await deleteStoreBanner(banner.id);

      if (editingId === banner.id) {
        resetForm();
      }

      setSuccess("Store banner deleted successfully.");
      await load();
    } catch (err) {
      console.error(err);
      setError(normalizeErrorMessage(err, "Failed to delete store banner."));
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const total = banners.length;
    const active = banners.filter((banner) => Boolean(banner.is_active)).length;
    const scheduled = banners.filter(
      (banner) => Boolean(banner.starts_at) || Boolean(banner.ends_at)
    ).length;
    const placements = new Set(banners.map((banner) => banner.placement)).size;

    return { total, active, scheduled, placements };
  }, [banners]);

  const needsSection = form.placement === "section_after";
  const createBlockedByPlan =
    bannerLimit !== null && banners.length >= bannerLimit;

  if (!bannersEnabled) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
            Storefront Marketing
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Store Banners
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
            Store banners are available for grocery, store, and hybrid businesses only.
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
        <div className="h-[280px] animate-pulse rounded-2xl bg-white" />
        <div className="h-[320px] animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTargetBanner)}
        title="Delete store banner"
        message={deleteTargetBanner ? `Delete "${deleteTargetBanner.title || placementLabel(deleteTargetBanner.placement)}"?` : ""}
        confirmLabel="Delete"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetBanner(null)}
        onConfirm={async () => {
          if (!deleteTargetBanner) return;
          await handleDelete(deleteTargetBanner);
          setDeleteTargetBanner(null);
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Storefront Marketing
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Store Banners
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
          Upload and schedule grocery/store storefront banners without changing restaurant menu pages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Banners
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
        <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
            Scheduled
          </div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">
            {stats.scheduled}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Placements Used
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {stats.placements}
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {bannerLimit !== null ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Store banners used:{" "}
          <span className="font-bold">
            {banners.length} / {bannerLimit}
          </span>
          {createBlockedByPlan
            ? ". Your plan limit has been reached. Existing banners can still be edited or deleted."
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
            {editingId ? "Edit Store Banner" : "Create Store Banner"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose where the banner appears on the grocery/store public storefront and optionally schedule its dates.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Banner title</label>
            <input
              value={form.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="Optional title"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">Placement</label>
            <select
              value={form.placement}
              onChange={(event) => updateField("placement", event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
            >
              {PLACEMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Store Section{needsSection ? " *" : ""}
            </label>
            <select
              value={form.store_section_id}
              onChange={(event) => updateField("store_section_id", event.target.value)}
              disabled={!needsSection}
              required={needsSection}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">— Select section —</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label className="mb-2 block text-sm font-bold text-slate-800">Banner image</label>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <BannerThumb
                  src={imagePreview}
                  alt={form.title || "Store banner preview"}
                />
                <div className="flex-1 space-y-3">
                  <input
                    type="file"
                    accept={IMAGE_ACCEPT}
                    onChange={handleImageChange}
                    className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-red-50 file:px-4 file:py-2 file:text-sm file:font-bold file:text-red-700 hover:file:bg-red-100"
                  />
                  <p className="text-xs text-slate-500">
                    Upload a JPG, PNG, or WEBP image up to 5 MB. Existing banners keep their current image until you replace it here.
                  </p>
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
              <span className="text-sm font-semibold text-slate-700">Active banner</span>
            </label>
          </div>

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
                ? "Update Banner"
                : "Create Banner"}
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
            <h2 className="text-xl font-black text-slate-900">Current Store Banners</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review and manage grocery/store storefront banners by placement and schedule.
            </p>
          </div>

          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            {banners.length} banners
          </span>
        </div>

        {banners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-lg font-black text-slate-900">No store banners yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              Upload your first banner to promote offers and categories on the grocery/store public shop.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {banners.map((banner) => {
              const active = Boolean(banner.is_active ?? true);
              const isDeleting = deletingId === banner.id;
              const scheduleLabel = banner.starts_at || banner.ends_at
                ? `${normalizeDateForInput(banner.starts_at) || "Now"} → ${normalizeDateForInput(banner.ends_at) || "Open"}`
                : "Always on";

              return (
                <div
                  key={banner.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col gap-4 p-5 sm:flex-row">
                    <BannerThumb
                      src={banner.image_url || banner.image}
                      alt={banner.title || placementLabel(banner.placement)}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg font-black text-slate-900">
                          {banner.title || "Untitled banner"}
                        </h3>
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
                          {placementLabel(banner.placement)}
                        </span>
                        {banner.store_section_title ? (
                          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                            {banner.store_section_title}
                          </span>
                        ) : null}
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          Sort {Number(banner.sort_order ?? 0)}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                          {scheduleLabel}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(banner)}
                          className="inline-flex items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-100"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTargetBanner(banner)}
                          disabled={isDeleting}
                          className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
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
