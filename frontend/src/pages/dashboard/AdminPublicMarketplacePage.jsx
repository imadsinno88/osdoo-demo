import { useEffect, useMemo, useState } from "react";
import AccordionSection from "../../components/AccordionSection";
import ImageUploadField from "../../components/ImageUploadField";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import { PageErrorPanel, PageLoadingPanel } from "../../components/PageLoadState";
import {
  DEFAULT_PLATFORM_BRANDING,
  getAdminPlatformSettings,
  updateAdminPlatformSettings,
} from "../../services/platformSettingsService";

const heroTextFields = [
  {
    key: "public_marketplace_heading",
    label: "Hero Heading",
    placeholder: "Browse businesses & grocery near you",
  },
  {
    key: "public_marketplace_subheading",
    label: "Hero Subheading",
    placeholder: "Fast, simple, and all in one place.",
    multiline: true,
  },
  {
    key: "public_marketplace_search_placeholder",
    label: "Search Placeholder",
    placeholder: "Search businesses, dishes, groceries…",
  },
];

const dealsTextFields = [
  {
    key: "public_marketplace_deals_title",
    label: "Deals Section Title",
    placeholder: "Today's best deals",
  },
  {
    key: "public_marketplace_deals_subtitle",
    label: "Deals Section Subtitle",
    placeholder: "Limited offers picked for you",
    multiline: true,
  },
];

const listingToggleFields = [
  {
    key: "public_marketplace_show_featured_section",
    label: "Show Featured section",
    description: "Shows the Featured row on Discover. Businesses must have the Featured flag set in Admin Restaurants.",
  },
  {
    key: "public_marketplace_show_sponsored_section",
    label: "Show Sponsored section",
    description: "Shows the Sponsored row on Discover. Businesses must have the Sponsored flag set in Admin Restaurants.",
  },
  {
    key: "public_marketplace_show_rating",
    label: "Show rating",
    description: "Display rating on listing cards.",
  },
  {
    key: "public_marketplace_show_review_count",
    label: "Show review count",
    description: "Display review count next to rating.",
  },
  {
    key: "public_marketplace_show_delivery_time",
    label: "Show delivery time",
    description: "Display ETA/delivery time if available.",
  },
  {
    key: "public_marketplace_show_price_level",
    label: "Show price level",
    description: "Display price level indicator if available.",
  },
  {
    key: "public_marketplace_show_tags",
    label: "Show tags",
    description: "Display listing tags when available.",
  },
];

function TextField({ field, value, onChange }) {
  const InputEl = field.multiline ? "textarea" : "input";
  const props = field.multiline ? { rows: 3 } : { type: "text" };
  return (
    <div>
      <label className="mb-2 block text-sm font-bold text-slate-800">
        {field.label}
      </label>
      <InputEl
        {...props}
        value={value || ""}
        placeholder={field.placeholder || ""}
        onChange={(e) => onChange(field.key, e.target.value)}
        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
      />
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-slate-300">
      <span className="flex-1">
        <span className="block text-sm font-semibold text-slate-900">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-5 text-slate-500">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        checked={!!checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 rounded-md border-slate-300 text-red-500 focus:ring-red-400"
      />
    </label>
  );
}

function normalizePromoBanners(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((row, index) => ({
      image: String(row?.image || "").trim(),
      title: String(row?.title || "").trim(),
      subtitle: String(row?.subtitle || "").trim(),
      cta_text: String(row?.cta_text || "").trim(),
      cta_link: String(row?.cta_link || "").trim(),
      active: row?.active !== false,
      order: Number.isFinite(Number(row?.order ?? row?.sort_order))
        ? Number(row.order ?? row.sort_order)
        : index + 1,
    }))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function normalizeDiscoverCategories(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((row, index) => ({
      id: String(row?.id || `cat-${index + 1}`),
      name: String(row?.name || "").trim(),
      key: String(row?.key || "").trim(),
      image: String(row?.image || "").trim(),
      active: row?.active !== false,
      order: Number.isFinite(Number(row?.order)) ? Number(row.order) : index + 1,
    }))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function normalizeDiscoverSections(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((row, index) => ({
      id: String(row?.id || `section-${index + 1}`).trim(),
      title: String(row?.title || "").trim(),
      subtitle: String(row?.subtitle || "").trim(),
      type: (() => {
        const raw = String(row?.type || "featured")
          .trim()
          .toLowerCase();
        if (raw === "store") return "stores";
        if (raw === "markets") return "grocery";
        if (
          [
            "featured",
            "restaurants",
            "stores",
            "grocery",
            "hybrid",
            "custom",
          ].includes(raw)
        ) {
          return raw;
        }
        return "featured";
      })(),
      style: (() => {
        const raw = String(row?.style || "carousel")
          .trim()
          .toLowerCase();
        return ["carousel", "grid", "compact"].includes(raw) ? raw : "carousel";
      })(),
      business_ids: (() => {
        const source = Array.isArray(row?.business_ids)
          ? row.business_ids
          : Array.isArray(row?.businessIds)
          ? row.businessIds
          : typeof row?.business_ids === "string"
          ? row.business_ids.split(",")
          : typeof row?.businessIds === "string"
          ? row.businessIds.split(",")
          : [];
        return source
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id) && id > 0);
      })(),
      active: row?.active !== false,
      order: Number.isFinite(Number(row?.order)) ? Number(row.order) : index + 1,
    }))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function parseBusinessIdsInput(raw) {
  return Array.from(
    new Set(
      String(raw || "")
    .split(",")
    .map((part) => Number(part.trim()))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
}

export default function AdminPublicMarketplacePage() {
  const { ready, loading, error: loadError, run } = usePageInitialFetch();
  const [form, setForm] = useState(DEFAULT_PLATFORM_BRANDING);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    (async () => {
      await run(
        async () => {
          const settings = await getAdminPlatformSettings();
          setForm(settings);
        },
        { fallbackMessage: "Unable to load public marketplace settings." }
      );
    })();
  }, [run]);

  const promoBanners = useMemo(
    () => normalizePromoBanners(form.promo_banners),
    [form.promo_banners]
  );
  const discoverCategories = useMemo(
    () => normalizeDiscoverCategories(form.discover_categories),
    [form.discover_categories]
  );
  const discoverSections = useMemo(
    () => normalizeDiscoverSections(form.discover_sections),
    [form.discover_sections]
  );

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setMessage("");
    setSaveError("");
  }

  function setBanners(next) {
    updateField("promo_banners", normalizePromoBanners(next));
  }

  function addBanner() {
    setBanners([
      ...promoBanners,
      {
        image: "",
        title: "",
        subtitle: "",
        cta_text: "",
        cta_link: "",
        active: true,
        order: promoBanners.length + 1,
      },
    ]);
  }

  function updateBanner(index, key, value) {
    const next = [...promoBanners];
    if (!next[index]) return;
    next[index] = { ...next[index], [key]: value };
    setBanners(next);
  }

  function reorderBanner(index, direction) {
    const next = [...promoBanners];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setBanners(next.map((row, i) => ({ ...row, order: i + 1 })));
  }

  function removeBanner(index) {
    setBanners(promoBanners.filter((_, i) => i !== index));
  }

  function setCategories(next) {
    updateField("discover_categories", normalizeDiscoverCategories(next));
  }

  function addCategory() {
    setCategories([
      ...discoverCategories,
      {
        id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: "",
        key: "",
        image: "",
        active: true,
        order: discoverCategories.length + 1,
      },
    ]);
  }

  function updateCategory(index, key, value) {
    const next = [...discoverCategories];
    if (!next[index]) return;
    next[index] = { ...next[index], [key]: value };
    setCategories(next);
  }

  function reorderCategory(index, direction) {
    const next = [...discoverCategories];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setCategories(next.map((row, i) => ({ ...row, order: i + 1 })));
  }

  function removeCategory(index) {
    setCategories(discoverCategories.filter((_, i) => i !== index));
  }

  function setSections(next) {
    updateField("discover_sections", normalizeDiscoverSections(next));
  }

  function addSection() {
    setSections([
      ...discoverSections,
      {
        id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: "",
        subtitle: "",
        type: "featured",
        style: "carousel",
        business_ids: [],
        active: true,
        order: discoverSections.length + 1,
      },
    ]);
  }

  function updateSection(index, key, value) {
    const next = [...discoverSections];
    if (!next[index]) return;
    next[index] = { ...next[index], [key]: value };
    setSections(next);
  }

  function reorderSection(index, direction) {
    const next = [...discoverSections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setSections(next.map((row, i) => ({ ...row, order: i + 1 })));
  }

  function removeSection(index) {
    setSections(discoverSections.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setMessage("");
      setSaveError("");
      const dealsLimitRaw = Number(form.public_marketplace_deals_limit);
      const dealsLimit = Number.isFinite(dealsLimitRaw)
        ? Math.min(24, Math.max(1, Math.floor(dealsLimitRaw)))
        : 6;

      const payload = {
        ...form,
        promo_banners: promoBanners,
        discover_categories: discoverCategories,
        discover_sections: discoverSections,
        public_marketplace_deals_limit: dealsLimit,
      };
      const settings = await updateAdminPlatformSettings(payload);
      setForm(settings);
      setMessage("Public marketplace settings saved successfully.");
    } catch (err) {
      console.error("Failed to save public marketplace settings:", err);
      setSaveError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save public marketplace settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <PageLoadingPanel
        title="Public Marketplace"
        message="Loading public marketplace settings…"
      />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={loadError}
        onRetry={() =>
          run(
            async () => {
              const settings = await getAdminPlatformSettings();
              setForm(settings);
            },
            { fallbackMessage: "Unable to load public marketplace settings." }
          )
        }
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Public Marketplace</h2>
        <p className="mt-2 text-sm text-slate-500">
          Configure Discover content and visibility from one settings contract.
        </p>
      </div>

      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}
      {saveError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {saveError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <AccordionSection
          title="Discover page availability"
          description="Toggle public marketplace without changing routes."
          defaultOpen
        >
          <ToggleRow
            label="Enable public marketplace page"
            checked={form.public_marketplace_enabled}
            onChange={(value) => updateField("public_marketplace_enabled", value)}
          />
        </AccordionSection>

        <AccordionSection
          title="Hero section"
          description="Top Discover heading and search copy."
          defaultOpen
        >
          <div className="space-y-4">
            <ToggleRow
              label='Show "Delivering to" location label'
              checked={form.public_marketplace_show_location_label}
              onChange={(value) =>
                updateField("public_marketplace_show_location_label", value)
              }
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {heroTextFields.map((field) => (
                <div key={field.key} className={field.multiline ? "md:col-span-2" : ""}>
                  <TextField field={field} value={form[field.key]} onChange={updateField} />
                </div>
              ))}
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Promo banners / Slider"
          description="Contract key: promo_banners"
          defaultOpen
        >
          <div className="space-y-4">
            <ToggleRow
              label="Show promo banner section"
              checked={form.public_marketplace_show_hero_promo}
              onChange={(value) => updateField("public_marketplace_show_hero_promo", value)}
            />
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Banners
                </p>
                <button
                  type="button"
                  onClick={addBanner}
                  className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-red-300 hover:text-[var(--color-primary)]"
                >
                  Add banner
                </button>
              </div>
              <div className="space-y-4">
                {promoBanners.map((banner, index) => (
                  <div key={`banner-${index}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={banner.active !== false}
                          onChange={(e) => updateBanner(index, "active", e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-red-500 focus:ring-red-400"
                        />
                        Active
                      </label>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => reorderBanner(index, -1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↑</button>
                        <button type="button" onClick={() => reorderBanner(index, 1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↓</button>
                        <button type="button" onClick={() => removeBanner(index)} className="rounded border border-red-200 px-2 py-1 text-xs text-[var(--color-primary)]">Remove</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <ImageUploadField
                          label="Banner image"
                          value={banner.image}
                          folder="platform/marketplace"
                          onChange={(url) => updateBanner(index, "image", url)}
                        />
                      </div>
                      <input value={banner.title} onChange={(e) => updateBanner(index, "title", e.target.value)} placeholder="Title" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                      <input value={banner.cta_text} onChange={(e) => updateBanner(index, "cta_text", e.target.value)} placeholder="CTA text" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                      <textarea rows={3} value={banner.subtitle} onChange={(e) => updateBanner(index, "subtitle", e.target.value)} placeholder="Subtitle" className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                      <input value={banner.cta_link} onChange={(e) => updateBanner(index, "cta_link", e.target.value)} placeholder="CTA link (#promo-carousel or https://...)" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                      <input type="number" min={1} value={banner.order || index + 1} onChange={(e) => updateBanner(index, "order", Number(e.target.value) || index + 1)} placeholder="Order" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                    </div>
                  </div>
                ))}
                {promoBanners.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                    No banners configured.
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Discover categories"
          description="Contract key: discover_categories"
          defaultOpen
        >
          <div className="space-y-4">
            <ToggleRow
              label="Show categories on Discover"
              description="Controls visibility of the Browse by category section."
              checked={form.public_marketplace_show_categories}
              onChange={(value) =>
                updateField("public_marketplace_show_categories", value)
              }
            />
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Categories
              </p>
              <button
                type="button"
                onClick={addCategory}
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-red-300 hover:text-[var(--color-primary)]"
              >
                Add category
              </button>
            </div>
            <div className="space-y-4">
              {discoverCategories.map((category, index) => (
                <div key={category.id || `category-${index}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={category.active !== false}
                        onChange={(e) => updateCategory(index, "active", e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-red-500 focus:ring-red-400"
                      />
                      Active
                    </label>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => reorderCategory(index, -1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↑</button>
                      <button type="button" onClick={() => reorderCategory(index, 1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↓</button>
                      <button type="button" onClick={() => removeCategory(index)} className="rounded border border-red-200 px-2 py-1 text-xs text-[var(--color-primary)]">Remove</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <input value={category.name} onChange={(e) => updateCategory(index, "name", e.target.value)} placeholder="Category name (e.g. Restaurants)" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                    <input value={category.key} onChange={(e) => updateCategory(index, "key", e.target.value)} placeholder="Category key (e.g. restaurants)" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                    <div className="md:col-span-2">
                      <ImageUploadField
                        label="Category image"
                        value={category.image}
                        folder="platform/marketplace/categories"
                        onChange={(url) => updateCategory(index, "image", url)}
                      />
                      <div className="mt-2">
                        {category.image ? (
                          <img
                            src={category.image}
                            alt={category.name || "Category preview"}
                            className="h-20 w-32 rounded-xl border border-slate-200 object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="inline-flex h-20 w-32 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-[radial-gradient(circle_at_top,#f8fafc,transparent_70%)] text-slate-500">
                            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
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
                            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                              Awaiting image
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <input type="number" min={1} value={category.order || index + 1} onChange={(e) => updateCategory(index, "order", Number(e.target.value) || index + 1)} placeholder="Order" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                  </div>
                </div>
              ))}
              {discoverCategories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                  No categories configured.
                </div>
              ) : null}
            </div>
          </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Discover sections"
          description="Contract key: discover_sections"
          defaultOpen
        >
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Sections
              </p>
              <button
                type="button"
                onClick={addSection}
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-red-300 hover:text-[var(--color-primary)]"
              >
                Add section
              </button>
            </div>
            <div className="space-y-4">
              {discoverSections.map((section, index) => (
                <div
                  key={section.id || `section-${index}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={section.active !== false}
                        onChange={(e) => updateSection(index, "active", e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-red-500 focus:ring-red-400"
                      />
                      Active
                    </label>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => reorderSection(index, -1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↑</button>
                      <button type="button" onClick={() => reorderSection(index, 1)} className="rounded border border-slate-200 px-2 py-1 text-xs">↓</button>
                      <button type="button" onClick={() => removeSection(index)} className="rounded border border-red-200 px-2 py-1 text-xs text-[var(--color-primary)]">Remove</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <input
                      value={section.title}
                      onChange={(e) => updateSection(index, "title", e.target.value)}
                      placeholder="Section title"
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                    />
                    <input
                      value={section.subtitle || ""}
                      onChange={(e) =>
                        updateSection(index, "subtitle", e.target.value)
                      }
                      placeholder="Section subtitle (optional)"
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                    />
                    <select
                      value={section.type || "featured"}
                      onChange={(e) => updateSection(index, "type", e.target.value)}
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                    >
                      <option value="featured">featured</option>
                      <option value="restaurants">restaurants</option>
                      <option value="stores">stores</option>
                      <option value="grocery">grocery</option>
                      <option value="hybrid">hybrid</option>
                      <option value="custom">custom</option>
                    </select>
                    <select
                      value={section.style || "carousel"}
                      onChange={(e) => updateSection(index, "style", e.target.value)}
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                    >
                      <option value="carousel">carousel</option>
                      <option value="grid">grid</option>
                      <option value="compact">compact</option>
                    </select>
                    <input
                      className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                      placeholder="Business IDs (comma-separated). Required for custom."
                      value={section.business_ids.join(", ")}
                      onChange={(e) => updateSection(index, "business_ids", parseBusinessIdsInput(e.target.value))}
                    />
                    {section.type === "custom" ? (
                      <p className="md:col-span-2 text-xs text-slate-500">
                        Custom sections render only the businesses listed above.
                      </p>
                    ) : null}
                    <input type="number" min={1} value={section.order || index + 1} onChange={(e) => updateSection(index, "order", Number(e.target.value) || index + 1)} placeholder="Order" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100" />
                  </div>
                </div>
              ))}
              {discoverSections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                  No sections configured.
                </div>
              ) : null}
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Deals carousel"
          description="Deals row settings."
        >
          <div className="space-y-4">
            <ToggleRow
              label="Show deals carousel"
              checked={form.public_marketplace_show_deals_carousel}
              onChange={(value) => updateField("public_marketplace_show_deals_carousel", value)}
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {dealsTextFields.map((field) => (
                <div key={field.key} className={field.multiline ? "md:col-span-2" : ""}>
                  <TextField field={field} value={form[field.key]} onChange={updateField} />
                </div>
              ))}
              <input
                type="number"
                min={1}
                max={24}
                value={form.public_marketplace_deals_limit || 6}
                onChange={(e) => updateField("public_marketplace_deals_limit", e.target.value)}
                className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
              />
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Listings display"
          description="Card metadata toggles."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {listingToggleFields.map((field) => (
              <ToggleRow
                key={field.key}
                label={field.label}
                description={field.description}
                checked={!!form[field.key]}
                onChange={(value) => updateField(field.key, value)}
              />
            ))}
          </div>
        </AccordionSection>

        <div className="sticky bottom-4 flex items-center justify-end rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm backdrop-blur">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-xl bg-red-500 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save public marketplace"}
          </button>
        </div>
      </form>
    </div>
  );
}
