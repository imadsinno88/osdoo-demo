import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import CustomerMobileShell from "../../layouts/CustomerMobileShell";
import ShareViewHeader from "../../components/public/ShareViewHeader";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import { getPublicMenu } from "../../services/publicMenuService";
import { getPublicMarketplaceCategories } from "../../services/marketplaceCategoryService";
import { getPublicPlatformSettings } from "../../services/platformSettingsService";
import { getPublicStoreBanners } from "../../services/storeBannerService";
import { getPublicStoreSections } from "../../services/storeSectionService";
import useGroceryCart from "../../hooks/useGroceryCart";
import GroceryHeader from "../../components/grocery/GroceryHeader";
import GroceryHeroCarousel from "../../components/grocery/GroceryHeroCarousel";
import GroceryCategoryGrid from "../../components/grocery/GroceryCategoryGrid";
import GrocerySectionRow from "../../components/grocery/GrocerySectionRow";
import GroceryProductCard, {
  isDealProduct,
} from "../../components/grocery/GroceryProductCard";
import CartDrawer from "../../components/grocery/CartDrawer";
import HybridModeTabs from "../../components/public/HybridModeTabs";
import {
  normalizeBusinessMode,
  BUSINESS_MODES,
  getPublicStorefrontModeEyebrow,
  getPublicStorefrontSearchPlaceholder,
} from "../../utils/businessMode";
import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { useDeliveryLocation } from "../../context/DeliveryLocationContext";
import { getDeliveryLocationTopbarCopy } from "../../utils/deliveryLocationStorage";
import DeliveryLocationSheet from "../../components/delivery/DeliveryLocationSheet";
import { useCustomerCheckoutContext } from "../../hooks/useCustomerCheckoutContext";
import { resolveMapPickerPolicy } from "../../utils/mapPolicy";

/**
 * PublicShopPage — Grocery storefront homepage.
 *
 * Search-first, category-led, homepage-style browsing experience
 * (think NokNok / Toters Grocery), fully isolated from the restaurant
 * menu + POS flows:
 *
 *   - Consumes the existing `/api/public/menu/:slug` endpoint only.
 *     No new backend surface, no new services.
 *   - Cart state is owned by the `useGroceryCart(slug)` hook,
 *     persisted per-shop in `localStorage`. Never touches CartContext
 *     or the POS cart.
 *   - Checkout hand-off is unchanged: the drawer's Checkout button
 *     navigates to `/shop/:slug/checkout` (already wired in a
 *     previous phase).
 *
 * Homepage layout (top → bottom):
 *   1. Sticky GroceryHeader (brand + cart + search).
 *   2. Promotional GroceryHeroCarousel (settings/data-driven only).
 *   3. GroceryCategoryGrid with "Shop by category" tiles built
 *      dynamically from the grocery items that actually exist.
 *   4. A stack of GrocerySectionRow instances, one per category,
 *      each with a horizontally-scrolling product row. Category names
 *      drive section titles so product sections self-adapt to each
 *      restaurant's catalogue (Fruit & Veg, Snacks, Dairy, ...).
 *   5. Floating cart FAB (bottom-right).
 *   6. Slide-in CartDrawer (reused).
 *
 * Search UX:
 *   - Pure client-side filter over the grocery item list.
 *   - When the search field has a value, homepage sections are
 *     replaced with a single flat "Search results" grid so users see
 *     matches without scrolling past banners / rows.
 *
 * Category interaction:
 *   - Tapping a category tile smoothly scrolls to its section (rows
 *     have IDs of the form `grocery-section-<categoryId>`).
 *
 * Business Mode guard:
 *   - Restaurant-only (`restaurant`, legacy `food`) businesses are
 *     redirected to `/menu/:slug`. Grocery, store, and hybrid stay here.
 *     See `useEffect` below.
 */

/** Match restaurant-menu behaviour: backend ships no `item.type` yet,
 * so a strict `type === "grocery"` filter would empty the page for
 * every real shop. We fall back to "all items" whenever no item in
 * the payload carries a `type` field at all — that way:
 *   - Future backend that starts tagging items with `type` keeps
 *     working and only grocery items appear.
 *   - Legacy data (no type anywhere) still renders naturally. */
function selectGroceryItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const normalizeItemImage = (item) => {
    if (!item || typeof item !== "object") return item;
    return {
      ...item,
      image: normalizeMediaUrl(item.image || item.image_url || item.photo || null),
    };
  };

  // Batch C: item_kind is the authoritative signal. When ANY item in the
  // payload carries item_kind (added in Batch B), filter to retail only —
  // this keeps food items off the grocery/store/hybrid shop page.
  const anyHasItemKind = rawItems.some((item) => item?.item_kind != null);
  if (anyHasItemKind) {
    return rawItems
      .filter((item) => item?.item_kind === "retail")
      .map(normalizeItemImage);
  }

  // Legacy fallback: no item carries item_kind yet — fall through to the
  // older `type` field check so pre-migration shops still render correctly.
  const anyHasType = rawItems.some(
    (item) => item && typeof item.type !== "undefined" && item.type !== null
  );

  if (!anyHasType) return rawItems.filter(Boolean).map(normalizeItemImage);

  return rawItems
    .filter((item) => item?.type === "grocery")
    .map(normalizeItemImage);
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

function buildDescendantIdsByCategory(nodes, map = new Map()) {
  nodes.forEach((node) => {
    const id = Number(node?.id);
    if (!Number.isFinite(id)) {
      return;
    }

    const childIds = buildDescendantIdsByCategory(node.children || [], map);
    map.set(id, [id, ...childIds]);
  });

  return nodes.flatMap((node) => {
    const id = Number(node?.id);
    return Number.isFinite(id) ? map.get(id) || [id] : [];
  });
}

function interleaveSectionsWithBanners(sections, banners) {
  if (!Array.isArray(sections) || sections.length === 0) {
    return [];
  }

  if (!Array.isArray(banners) || banners.length === 0 || sections.length < 2) {
    return sections.map((section) => ({ type: "section", section }));
  }

  const blocks = [];
  let bannerIndex = 0;

  sections.forEach((section, index) => {
    blocks.push({ type: "section", section });

    const shouldInsertBanner =
      index < sections.length - 1 && (index + 1) % 2 === 0;

    if (shouldInsertBanner) {
      blocks.push({
        type: "banner",
        banner: banners[bannerIndex % banners.length],
        key: `banner-${bannerIndex}-${banners[bannerIndex % banners.length]?.id || index}`,
      });
      bannerIndex += 1;
    }
  });

  return blocks;
}

function toFiniteNumber(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function toTimestamp(value) {
  if (!value) return 0;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function compareNumbersDesc(left, right) {
  return right - left;
}

function compareItemsForSort(left, right, sortMode) {
  const leftScore = toFiniteNumber(left?.ranking_score);
  const rightScore = toFiniteNumber(right?.ranking_score);
  const leftOrders = toFiniteNumber(left?.orders_count);
  const rightOrders = toFiniteNumber(right?.orders_count);
  const leftViews = toFiniteNumber(left?.views_count);
  const rightViews = toFiniteNumber(right?.views_count);
  const leftCreated = toTimestamp(left?.created_at);
  const rightCreated = toTimestamp(right?.created_at);
  const leftId = toFiniteNumber(left?.id);
  const rightId = toFiniteNumber(right?.id);

  const compareByPriority = (pairs) => {
    for (const [a, b] of pairs) {
      const result = compareNumbersDesc(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };

  if (sortMode === "popular") {
    return compareByPriority([
      [leftOrders, rightOrders],
      [leftScore, rightScore],
      [leftViews, rightViews],
      [leftCreated, rightCreated],
      [leftId, rightId],
    ]);
  }

  if (sortMode === "newest") {
    return compareByPriority([
      [leftCreated, rightCreated],
      [leftScore, rightScore],
      [leftOrders, rightOrders],
      [leftId, rightId],
    ]);
  }

  return compareByPriority([
    [leftScore, rightScore],
    [leftOrders, rightOrders],
    [leftViews, rightViews],
    [leftCreated, rightCreated],
    [leftId, rightId],
  ]);
}

function sortItemsByMode(items, sortMode = "smart") {
  if (!Array.isArray(items) || items.length <= 1) return Array.isArray(items) ? items : [];
  return [...items].sort((left, right) => compareItemsForSort(left, right, sortMode));
}

function normalizeSortModeList(rawModes, smartRankingEnabled) {
  const fallback = smartRankingEnabled
    ? ["smart", "popular", "newest"]
    : ["popular", "newest"];
  const allowed = new Set(["smart", "popular", "newest"]);
  const normalized = Array.isArray(rawModes)
    ? rawModes.filter((mode) => allowed.has(String(mode)))
    : [];
  return normalized.length > 0 ? normalized : fallback;
}

function getSortModeLabel(mode) {
  switch (mode) {
    case "popular":
      return "Popular";
    case "newest":
      return "Newest";
    case "smart":
    default:
      return "Smart";
  }
}

function takeUniqueProducts(items, limit = 12) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const seen = new Set();
  const selected = [];

  for (const item of items) {
    const id = Number(item?.id);
    if (!Number.isFinite(id) || seen.has(id)) {
      continue;
    }

    seen.add(id);
    selected.push(item);

    if (selected.length >= limit) {
      break;
    }
  }

  return selected;
}

function getClosedStorefrontMessage(name, mode) {
  const trimmedName = String(name || "").trim();

  if (mode === BUSINESS_MODES.GROCERY || mode === BUSINESS_MODES.STORE) {
    return trimmedName ? `${trimmedName} is currently closed` : "This store is currently closed";
  }

  if (mode === BUSINESS_MODES.HYBRID) {
    return trimmedName ? `${trimmedName} is currently closed` : "This business is currently closed";
  }

  return trimmedName ? `${trimmedName} is currently closed` : "This business is currently closed";
}

function appendSectionAfterBanners(blocks, sectionAfterBySectionId) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [];
  }

  const enhanced = [];

  blocks.forEach((block) => {
    enhanced.push(block);

    if (block?.type !== "section") {
      return;
    }

    const sectionId = Number(block?.section?.id);
    if (!Number.isFinite(sectionId)) {
      return;
    }

    const matched = sectionAfterBySectionId.get(sectionId) || [];
    matched.forEach((banner, index) => {
      enhanced.push({
        type: "banner",
        banner,
        key: `section-after-${sectionId}-${banner?.id || index}`,
      });
    });
  });

  return enhanced;
}

function InlineStoreBanner({ banner }) {
  const image = normalizeMediaUrl(banner?.image || banner?.image_url || null);

  if (!image && !banner?.title) {
    return null;
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-7 sm:px-6">
      <div className="group overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-md">
        <div className="relative min-h-[190px] overflow-hidden sm:min-h-[220px]">
          {image ? (
            <img
              src={image}
              alt={banner?.title || "Store banner"}
              className="absolute inset-0 h-full w-full object-cover transition duration-300 md:group-hover:scale-[1.02]"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-white to-slate-50" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/[0.15] to-transparent" />
          <div className="relative z-10 flex min-h-[190px] items-end p-5 sm:min-h-[220px] sm:p-7">
            <div className="max-w-[78%] sm:max-w-xl">
              <p className="text-[10px] font-black uppercase tracking-[0.26em] text-white/75">
                Store Banner
              </p>
              {banner?.title ? (
                <h3 className="mt-2 text-2xl font-black leading-tight text-white sm:text-3xl">
                  {banner.title}
                </h3>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function GroceryFilterBar({
  sortMode,
  onSortMode,
  sortOptions,
  categoryChips,
  categoryFilter,
  onCategoryFilter,
  brandChips,
  brandFilter,
  onBrandFilter,
  availabilityFilter,
  onAvailabilityFilter,
  hasUnavailableItems,
  hasActiveFilters,
  activeFilterCount,
  onClearFilters,
  isOpen,
  onToggle,
}) {
  const hasExpandableFilters =
    categoryChips.length > 0 || brandChips.length > 0 || hasUnavailableItems;
  const visibleSortOptions =
    Array.isArray(sortOptions) && sortOptions.length > 0
      ? sortOptions
      : [{ id: "smart", label: "Smart" }, { id: "popular", label: "Popular" }, { id: "newest", label: "Newest" }];

  return (
    <div className="sticky top-[var(--shop-header-h,112px)] z-20 border-b border-slate-100 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto max-w-6xl px-3 sm:px-4">
        <div className="flex flex-col gap-2 py-2.5">
          <div>
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
              Sort by
            </p>
            <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {visibleSortOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSortMode?.(option.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    sortMode === option.id
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {hasExpandableFilters ? (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggle}
                  aria-expanded={isOpen}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    isOpen || hasActiveFilters
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3.5 w-3.5">
                    <path
                      d="M2 4h12M4 8h8M6 12h4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-primary)] text-[10px] font-black text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {categoryFilter !== null && (
                    <button
                      type="button"
                      onClick={() => onCategoryFilter(null)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-primary)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/20"
                    >
                      {categoryChips.find((c) => Number(c.id) === categoryFilter)?.name || "Category"}
                      <span aria-hidden="true" className="ml-0.5 opacity-70">×</span>
                    </button>
                  )}
                  {brandFilter !== null && (
                    <button
                      type="button"
                      onClick={() => onBrandFilter(null)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-primary)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/20"
                    >
                      {brandChips.find((b) => b.id === brandFilter)?.name || "Brand"}
                      <span aria-hidden="true" className="ml-0.5 opacity-70">×</span>
                    </button>
                  )}
                  {availabilityFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => onAvailabilityFilter("all")}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-primary)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/20"
                    >
                      {availabilityFilter === "available" ? "Available only" : "Out of stock"}
                      <span aria-hidden="true" className="ml-0.5 opacity-70">×</span>
                    </button>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="space-y-3 pb-1 pt-1">
                  {categoryChips.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Category
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <button
                          type="button"
                          onClick={() => onCategoryFilter(null)}
                          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                            categoryFilter === null
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          All
                        </button>
                        {categoryChips.map((cat) => {
                          const id = Number(cat.id);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => onCategoryFilter(categoryFilter === id ? null : id)}
                              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                                categoryFilter === id
                                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                              }`}
                            >
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {brandChips.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Brand
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <button
                          type="button"
                          onClick={() => onBrandFilter(null)}
                          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                            brandFilter === null
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          All brands
                        </button>
                        {brandChips.map((brand) => (
                          <button
                            key={brand.id}
                            type="button"
                            onClick={() => onBrandFilter(brandFilter === brand.id ? null : brand.id)}
                            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                              brandFilter === brand.id
                                ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                            }`}
                          >
                            {brand.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Availability
                    </p>
                    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {(hasUnavailableItems
                        ? ["all", "available", "unavailable"]
                        : ["all", "available"]
                      ).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onAvailabilityFilter(opt)}
                          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                            availabilityFilter === opt
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {opt === "all"
                            ? "All"
                            : opt === "available"
                            ? "Available"
                            : "Out of stock"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function EmptyCategoryPlaceholder({ categoryName, onBack, onReset }) {
  return (
    <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-12 text-center shadow-sm">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-7 w-7">
            <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.6" />
            <path d="M9 9h6M9 12h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
        <p className="text-base font-bold text-slate-800">Nothing here yet</p>
        <p className="max-w-sm text-xs leading-relaxed text-slate-500">
          <strong>{categoryName}</strong> doesn&apos;t have any products at the moment. Try a different category.
        </p>
        <div className="mt-1 flex gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded-full bg-[var(--color-primary)] px-4 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
          >
            All categories
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyCatalogPlaceholder({ isShareView }) {
  return (
    <div
      className={`mx-auto max-w-6xl sm:px-6 ${
        isShareView ? "mt-4 px-3" : "mt-6 px-4"
      }`.trim()}
    >
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-12 text-center shadow-sm">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[var(--color-primary)]">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-7 w-7">
            <path
              d="M4 7h16l-1.5 11.5A2 2 0 0 1 16.52 20H7.48a2 2 0 0 1-1.98-1.5L4 7zM8 7V5a4 4 0 0 1 8 0v2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <p className="text-base font-bold text-slate-800">Catalogue coming soon</p>
        <p className="max-w-sm text-xs leading-relaxed text-slate-500">
          The shop hasn't published any grocery products yet. Check back later or explore other stores.
        </p>
      </div>
    </div>
  );
}

function OwnerSectionBlock({ section, cart, onAdd, onIncrease, onDecrease, restaurant }) {
  const { items = [], title, subtitle, anchorId, layout, marketplace_category_id: marketplaceCategoryId } = section;

  if (items.length === 0) return null;

  if (layout === "grid") {
    return (
      <section
        id={anchorId}
        className="mx-auto max-w-6xl px-3 pt-6 sm:px-4"
      >
        <div className="mb-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--color-primary)]">
              {section.source_type === "auto" ? "Fresh picks" : "Section"}
            </p>
            <h2 className="text-lg font-black text-slate-900 sm:text-xl">{title}</h2>
            {subtitle ? (
              <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">{subtitle}</p>
            ) : null}
          </div>
          {marketplaceCategoryId ? (
            <button
              type="button"
              onClick={() => section.onSeeAll?.()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-50"
            >
              All items
              <svg
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="h-3.5 w-3.5"
              >
                <path
                  d="M6 3l5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {items.map((item) => (
            <GroceryProductCard
              key={item.id}
              product={item}
              quantity={cart.getQuantity(item.id)}
              onAdd={onAdd}
              onIncrease={onIncrease}
              onDecrease={onDecrease}
              currencySettings={restaurant}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <GrocerySectionRow
      id={anchorId}
      title={title}
      kicker={section.source_type === "auto" ? "Fresh picks" : undefined}
      subtitle={subtitle}
      items={items}
      getQuantity={cart.getQuantity}
      onAdd={onAdd}
      onIncrease={onIncrease}
      onDecrease={onDecrease}
      currencySettings={restaurant}
      onSeeAll={marketplaceCategoryId ? () => section.onSeeAll?.() : undefined}
    />
  );
}

export default function PublicShopPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isShareView = useMemo(
    () => new URLSearchParams(location.search).get("view") === "share",
    [location.search]
  );
  const { platformName } = usePlatformBranding();

  const [menu, setMenu] = useState(null);
  const [publicMarketplaceCategoryTree, setPublicMarketplaceCategoryTree] = useState([]);
  const [publicStoreBanners, setPublicStoreBanners] = useState([]);
  const [ownerSections, setOwnerSections] = useState([]);
  const [platformSettings, setPlatformSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [brandFilter, setBrandFilter] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [sortMode, setSortMode] = useState("smart");

  const [searchValue, setSearchValue] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);
  const [activeMarketplaceCategoryId, setActiveMarketplaceCategoryId] = useState(null);
  const [pendingMarketplaceScrollId, setPendingMarketplaceScrollId] = useState(null);
  const { isCustomer, savedAddresses } = useCustomerCheckoutContext();
  const { deliveryLocation } = useDeliveryLocation();
  const deliveryTopbarCopy = useMemo(
    () => getDeliveryLocationTopbarCopy(deliveryLocation),
    [deliveryLocation]
  );

  const cart = useGroceryCart(slug);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [data, settings, marketplaceData, storeBannerData, sectionsData] = await Promise.all([
          getPublicMenu(slug, { surface: "shop" }),
          getPublicPlatformSettings(),
          getPublicMarketplaceCategories(slug).catch(() => ({
            categories: [],
            flatCategories: [],
          })),
          getPublicStoreBanners(slug).catch(() => []),
          getPublicStoreSections(slug).catch(() => []),
        ]);
        if (cancelled) return;
        if (!data || data.success === false) {
          setError(data?.message || "Shop not found.");
          setMenu(null);
          setPlatformSettings(settings || null);
          setPublicMarketplaceCategoryTree([]);
          setPublicStoreBanners([]);
          setOwnerSections([]);
        } else {
          setMenu(data);
          setPlatformSettings(settings || null);
          setPublicMarketplaceCategoryTree(
            Array.isArray(marketplaceData?.categories) ? marketplaceData.categories : []
          );
          setPublicStoreBanners(Array.isArray(storeBannerData) ? storeBannerData : []);
          setOwnerSections(Array.isArray(sectionsData) ? sectionsData : []);
        }
      } catch (err) {
        if (cancelled) return;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load this shop.";
        setError(msg);
        setMenu(null);
        setPlatformSettings(null);
        setPublicMarketplaceCategoryTree([]);
        setPublicStoreBanners([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    setActiveMarketplaceCategoryId(null);
    setPendingMarketplaceScrollId(null);
    setOwnerSections([]);
    setBrandFilter(null);
    setCategoryFilter(null);
    setAvailabilityFilter("all");
    setFiltersOpen(false);
  }, [slug]);

  const restaurant = menu?.restaurant ?? null;
  const storefrontFeatures = menu?.storefront_features || null;
  const smartRankingEnabled = storefrontFeatures?.smart_ranking !== false;
  const availableSortModes = useMemo(
    () => normalizeSortModeList(menu?.available_sort_modes, smartRankingEnabled),
    [menu?.available_sort_modes, smartRankingEnabled]
  );
  const sortOptions = useMemo(
    () => availableSortModes.map((mode) => ({ id: mode, label: getSortModeLabel(mode) })),
    [availableSortModes]
  );

  useEffect(() => {
    if (availableSortModes.length === 0) return;
    if (!availableSortModes.includes(sortMode)) {
      setSortMode(availableSortModes[0]);
    }
  }, [availableSortModes, sortMode]);

  // Business Mode guard. Restaurant-only businesses should use /menu.
  // Grocery, store, and hybrid stay on the shop storefront.
  // product note: `hybrid` also keeps /menu and /shop as separate valid entry
  // points—do not auto-merge routes here without an explicit product decision.
  useEffect(() => {
    if (!slug) return;
    if (!restaurant) return;

    const mode = normalizeBusinessMode(restaurant.business_mode);
    if (mode === BUSINESS_MODES.RESTAURANT) {
      navigate(`/menu/${slug}`, { replace: true });
    }
  }, [slug, restaurant, navigate]);

  const groceryItems = useMemo(
    () => selectGroceryItems(menu?.items),
    [menu]
  );

  const rankedGroceryItems = useMemo(
    () => sortItemsByMode(groceryItems, sortMode),
    [groceryItems, sortMode]
  );

  // Build an {id -> category} map from the API response so rows can
  // use the real category object (name, image, items_count) even when
  // a category has no items in the grocery subset.
  const categoryMap = useMemo(() => {
    const map = new Map();
    const raw = Array.isArray(menu?.categories) ? menu.categories : [];
    for (const c of raw) {
      if (!c) continue;
      const id = Number(c.id);
      if (!Number.isFinite(id)) continue;
      map.set(id, c);
    }
    return map;
  }, [menu]);

  const marketplaceCategoryTree = useMemo(
    () =>
      publicMarketplaceCategoryTree.length > 0
        ? publicMarketplaceCategoryTree
        : Array.isArray(menu?.marketplace_categories)
        ? menu.marketplace_categories
        : [],
    [menu, publicMarketplaceCategoryTree]
  );

  const flatMarketplaceCategories = useMemo(
    () => flattenMarketplaceCategories(marketplaceCategoryTree, []),
    [marketplaceCategoryTree]
  );

  const marketplaceCategoryMap = useMemo(() => {
    const map = new Map();

    flatMarketplaceCategories.forEach((category) => {
      const id = Number(category?.id);
      if (Number.isFinite(id)) {
        map.set(id, category);
      }
    });

    return map;
  }, [flatMarketplaceCategories]);

  const descendantIdsByMarketplaceCategory = useMemo(() => {
    const map = new Map();
    buildDescendantIdsByCategory(marketplaceCategoryTree, map);
    return map;
  }, [marketplaceCategoryTree]);

  const marketplaceSubtreeItemCountMap = useMemo(() => {
    const counts = new Map();

    flatMarketplaceCategories.forEach((category) => {
      const id = Number(category?.id);
      if (Number.isFinite(id)) {
        counts.set(id, 0);
      }
    });

    groceryItems.forEach((item) => {
      let currentId = Number(item?.marketplace_category_id);

      while (Number.isFinite(currentId) && marketplaceCategoryMap.has(currentId)) {
        counts.set(currentId, (counts.get(currentId) || 0) + 1);
        currentId = Number(marketplaceCategoryMap.get(currentId)?.parent_id);
      }
    });

    return counts;
  }, [flatMarketplaceCategories, groceryItems, marketplaceCategoryMap]);

  const rootMarketplaceCategoryMap = useMemo(() => {
    const map = new Map();

    flatMarketplaceCategories.forEach((category) => {
      const id = Number(category?.id);
      if (!Number.isFinite(id)) return;

      let rootId = id;
      let parentId = Number(category?.parent_id);

      while (Number.isFinite(parentId) && marketplaceCategoryMap.has(parentId)) {
        rootId = parentId;
        parentId = Number(marketplaceCategoryMap.get(parentId)?.parent_id);
      }

      map.set(id, rootId);
    });

    return map;
  }, [flatMarketplaceCategories, marketplaceCategoryMap]);

  const usesMarketplaceHierarchy = marketplaceCategoryTree.length > 0;

  // Group grocery items by category_id, preserving the original
  // ordering of the categories array so "Featured" categories come
  // first visually. Items whose category_id has no matching category
  // land in a synthetic "Other" bucket keyed by id=0 so the page
  // never drops valid grocery products.
  const sections = useMemo(() => {
    if (usesMarketplaceHierarchy) {
      const marketplaceBuckets = new Map();
      const uncategorizedItems = [];

      for (const item of rankedGroceryItems) {
        const marketplaceCategoryId = Number(item?.marketplace_category_id);
        if (
          Number.isFinite(marketplaceCategoryId) &&
          marketplaceCategoryMap.has(marketplaceCategoryId)
        ) {
          if (!marketplaceBuckets.has(marketplaceCategoryId)) {
            marketplaceBuckets.set(marketplaceCategoryId, []);
          }
          marketplaceBuckets.get(marketplaceCategoryId).push(item);
          continue;
        }

        uncategorizedItems.push(item);
      }

      const marketplaceSections = flatMarketplaceCategories
        .filter((category) => marketplaceBuckets.has(Number(category?.id)))
        .map((category) => {
          const categoryId = Number(category.id);
          const path = String(category.path || category.name || "").trim();
          const title = String(category.name || "Products").trim() || "Products";
          const kicker = path && path !== title
            ? path.slice(0, Math.max(0, path.length - title.length - 3))
            : undefined;

          return {
            id: `marketplace-${categoryId}`,
            anchorId: `grocery-section-marketplace-${categoryId}`,
            marketplaceCategoryId: categoryId,
            title,
            kicker,
            image: normalizeMediaUrl(category.image || category.image_url || null),
            rootId: rootMarketplaceCategoryMap.get(categoryId) || categoryId,
            items: marketplaceBuckets.get(categoryId) || [],
          };
        });

      if (uncategorizedItems.length === 0) {
        return marketplaceSections;
      }

      return [
        ...marketplaceSections,
        {
          id: "marketplace-uncategorized",
          anchorId: "grocery-section-marketplace-uncategorized",
          marketplaceCategoryId: null,
          title: "More products",
          kicker: "Uncategorized",
          image: null,
          rootId: null,
          items: uncategorizedItems,
        },
      ];
    }

    const buckets = new Map();

      for (const item of rankedGroceryItems) {
        const cid = Number(item?.category_id);
      const key = Number.isFinite(cid) && categoryMap.has(cid) ? cid : 0;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }

    const orderedCategoryIds = [];
    for (const c of menu?.categories ?? []) {
      const id = Number(c?.id);
      if (!Number.isFinite(id)) continue;
      if (buckets.has(id)) orderedCategoryIds.push(id);
    }
    if (buckets.has(0)) orderedCategoryIds.push(0);

    return orderedCategoryIds.map((id) => {
      const category = id === 0
        ? { id: 0, name: "Other picks", items_count: buckets.get(0).length }
        : categoryMap.get(id);
      return {
        id,
        anchorId: `grocery-section-${id}`,
        name: category?.name || "Picks",
        image: normalizeMediaUrl(category?.image || null),
        title: category?.name || "Picks",
        items: buckets.get(id),
      };
    });
  }, [
    rankedGroceryItems,
    menu,
    categoryMap,
    flatMarketplaceCategories,
    marketplaceCategoryMap,
    rootMarketplaceCategoryMap,
    usesMarketplaceHierarchy,
  ]);

  // Visual category tiles — one per section that has items. Uses the
  // real items_count from the grouped buckets so the hint stays
  // accurate after filtering.
  const visibleCategories = useMemo(
    () => {
      if (usesMarketplaceHierarchy) {
        const source = activeMarketplaceCategoryId
          ? marketplaceCategoryMap.get(activeMarketplaceCategoryId)?.children || []
          : marketplaceCategoryTree;

        return source.map((category) => {
            const id = Number(category?.id);

            return {
              id,
              name: category?.name || "Category",
              image: normalizeMediaUrl(category?.image || category?.image_url || null),
              items_count: marketplaceSubtreeItemCountMap.get(id) || 0,
            };
          });
      }

      return sections.map((section) => ({
        id: section.id,
        name: section.title,
        image: section.image,
        items_count: section.items.length,
      }));
    },
    [
      activeMarketplaceCategoryId,
      marketplaceCategoryMap,
      marketplaceCategoryTree,
      marketplaceSubtreeItemCountMap,
      sections,
      usesMarketplaceHierarchy,
    ]
  );

  const activeMarketplaceCategory = useMemo(() => {
    if (!usesMarketplaceHierarchy || !activeMarketplaceCategoryId) {
      return null;
    }

    return marketplaceCategoryMap.get(Number(activeMarketplaceCategoryId)) || null;
  }, [activeMarketplaceCategoryId, marketplaceCategoryMap, usesMarketplaceHierarchy]);

  const activeMarketplaceChildren = useMemo(() => {
    if (!activeMarketplaceCategory) {
      return [];
    }

    return Array.isArray(activeMarketplaceCategory.children)
      ? activeMarketplaceCategory.children
      : [];
  }, [activeMarketplaceCategory]);

  const activeMarketplaceDescendantIds = useMemo(() => {
    if (!activeMarketplaceCategoryId || !usesMarketplaceHierarchy) {
      return null;
    }

    return new Set(
      descendantIdsByMarketplaceCategory.get(Number(activeMarketplaceCategoryId)) || [
        Number(activeMarketplaceCategoryId),
      ]
    );
  }, [
    activeMarketplaceCategoryId,
    descendantIdsByMarketplaceCategory,
    usesMarketplaceHierarchy,
  ]);

  const renderedSections = useMemo(() => {
    if (!usesMarketplaceHierarchy || !activeMarketplaceDescendantIds) {
      return sections;
    }

    return sections.filter((section) => {
      const categoryId = Number(section?.marketplaceCategoryId);
      return Number.isFinite(categoryId) && activeMarketplaceDescendantIds.has(categoryId);
    });
  }, [activeMarketplaceDescendantIds, sections, usesMarketplaceHierarchy]);

  const marketplaceBrowseSummary = useMemo(() => {
    if (!usesMarketplaceHierarchy || !activeMarketplaceCategory) {
      return "";
    }

    const childCount = activeMarketplaceChildren.length;
    const itemCount =
      marketplaceSubtreeItemCountMap.get(Number(activeMarketplaceCategory.id)) || 0;

    if (childCount > 0) {
      return `${childCount} subcategor${childCount === 1 ? "y" : "ies"} · ${itemCount} item${
        itemCount === 1 ? "" : "s"
      }`;
    }

    if (itemCount > 0) {
      return `${itemCount} item${itemCount === 1 ? "" : "s"} in this category`;
    }

    return "Browse this category";
  }, [
    activeMarketplaceCategory,
    activeMarketplaceChildren.length,
    marketplaceSubtreeItemCountMap,
    usesMarketplaceHierarchy,
  ]);

  const activeCategoryImage = useMemo(
    () =>
      normalizeMediaUrl(
        activeMarketplaceCategory?.image ||
        activeMarketplaceCategory?.image_url ||
        null
      ),
    [activeMarketplaceCategory]
  );

  // Deals section — homepage row rendered above categories when at
  // least one grocery item is on sale. A product counts as a deal when
  // its `discount_price` beats its `price`, OR when the backend marks
  // it explicitly with `is_on_sale === true`. Capped to the top N so
  // the row never scrolls forever; additional deals still surface in
  // their own category sections below.
  const dealItems = useMemo(() => {
    if (rankedGroceryItems.length === 0) return [];
    return takeUniqueProducts(
      sortItemsByMode(rankedGroceryItems.filter(isDealProduct), "smart"),
      16
    );
  }, [rankedGroceryItems]);

  const bannersByPlacement = useMemo(() => {
    const groups = {
      homepage_top: [],
      homepage_between_sections: [],
      category_top: [],
      category_between_sections: [],
      section_after: [],
    };

    publicStoreBanners.forEach((banner) => {
      const placement = String(banner?.placement || "").trim();
      if (!groups[placement]) {
        return;
      }

      groups[placement].push(banner);
    });

    return groups;
  }, [publicStoreBanners]);

  const normalizedSearch = searchValue.trim().toLowerCase();
  const isSearching = normalizedSearch.length > 0;
  const mapPickerPolicy = useMemo(
    () =>
      resolveMapPickerPolicy({
        restaurant,
        platformSettings,
      }),
    [restaurant, platformSettings]
  );

  const activeFilterCount =
    (brandFilter !== null ? 1 : 0) +
    (categoryFilter !== null ? 1 : 0) +
    (availabilityFilter !== "all" ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;
  const showResultsView = isSearching || hasActiveFilters;

  const filteredResults = useMemo(() => {
    if (!showResultsView) return [];

    let items = rankedGroceryItems;

    if (isSearching) {
      const q = normalizedSearch;
      items = items.filter(
        (item) =>
          String(item?.name || "").toLowerCase().includes(q) ||
          String(item?.description || "").toLowerCase().includes(q) ||
          String(item?.brand_name || "").toLowerCase().includes(q)
      );
    }

    if (brandFilter !== null) {
      items = items.filter((item) => Number(item?.brand_id) === brandFilter);
    }

    if (categoryFilter !== null) {
      const ids =
        descendantIdsByMarketplaceCategory.get(categoryFilter) || [categoryFilter];
      const idSet = new Set(ids.map(Number));
      items = items.filter((item) =>
        idSet.has(Number(item?.marketplace_category_id))
      );
    }

    if (availabilityFilter === "available") {
      items = items.filter((item) => item?.is_available !== false);
    } else if (availabilityFilter === "unavailable") {
      items = items.filter((item) => item?.is_available === false);
    }

    return items;
  }, [
    showResultsView,
    rankedGroceryItems,
    isSearching,
    normalizedSearch,
    brandFilter,
    categoryFilter,
    availabilityFilter,
    descendantIdsByMarketplaceCategory,
  ]);

  const availableBrands = useMemo(() => {
    const map = new Map();
    rankedGroceryItems.forEach((item) => {
      const bid = Number(item?.brand_id);
      const bname = item?.brand_name;
      if (bid && bname) map.set(bid, { id: bid, name: bname });
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rankedGroceryItems]);

  const categoryFilterChips = useMemo(() => {
    if (!usesMarketplaceHierarchy) return [];
    return marketplaceCategoryTree
      .filter((cat) => (marketplaceSubtreeItemCountMap.get(Number(cat?.id)) || 0) > 0)
      .slice(0, 10);
  }, [marketplaceCategoryTree, marketplaceSubtreeItemCountMap, usesMarketplaceHierarchy]);

  const hasUnavailableItems = useMemo(
    () => rankedGroceryItems.some((item) => item?.is_available === false),
    [rankedGroceryItems]
  );

  const smartSectionSourceItems = useMemo(() => {
    if (!activeMarketplaceDescendantIds) {
      return rankedGroceryItems;
    }

    return rankedGroceryItems.filter((item) =>
      activeMarketplaceDescendantIds.has(Number(item?.marketplace_category_id))
    );
  }, [activeMarketplaceDescendantIds, rankedGroceryItems]);

  const trendingItems = useMemo(
    () => takeUniqueProducts(sortItemsByMode(smartSectionSourceItems, "smart"), 12),
    [smartSectionSourceItems]
  );

  const popularItems = useMemo(
    () => takeUniqueProducts(sortItemsByMode(smartSectionSourceItems, "popular"), 12),
    [smartSectionSourceItems]
  );

  const newArrivalItems = useMemo(
    () => takeUniqueProducts(sortItemsByMode(smartSectionSourceItems, "newest"), 12),
    [smartSectionSourceItems]
  );

  const smartSections = useMemo(() => {
    if (!smartRankingEnabled) {
      return [];
    }

    const rows = [];

    if (trendingItems.length > 0) {
      rows.push({
        id: "smart-trending",
        title: "🔥 Trending",
        kicker: "Smart ranking",
        subtitle: "Popular right now across this store.",
        items: trendingItems,
      });
    }

    if (popularItems.length > 0) {
      rows.push({
        id: "smart-popular",
        title: "⭐ Most Popular",
        kicker: "Best sellers",
        subtitle: "Top ordered products customers keep coming back for.",
        items: popularItems,
      });
    }

    if (newArrivalItems.length > 0) {
      rows.push({
        id: "smart-new",
        title: "🆕 New Arrivals",
        kicker: "Fresh in store",
        subtitle: "Recently added picks worth checking out.",
        items: newArrivalItems,
      });
    }

    return rows;
  }, [newArrivalItems, popularItems, smartRankingEnabled, trendingItems]);

  const handleAdd = useCallback(
    (product) => cart.addItem(product, 1),
    [cart]
  );
  const handleIncrease = useCallback((id) => cart.increaseQty(id), [cart]);
  const handleDecrease = useCallback((id) => cart.decreaseQty(id), [cart]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const goToCheckout = useCallback(() => {
    if (cart.itemCount === 0) return;
    setDrawerOpen(false);
    navigate(`/shop/${slug}/checkout`);
  }, [cart.itemCount, navigate, slug]);

  const scrollToSection = useCallback((categoryId) => {
    if (typeof document === "undefined") return;
    let targetId = `grocery-section-${categoryId}`;

    if (usesMarketplaceHierarchy) {
      const section = sections.find(
        (entry) =>
          Number(entry.marketplaceCategoryId) === Number(categoryId) ||
          Number(entry.rootId) === Number(categoryId)
      );
      if (section?.anchorId) {
        targetId = section.anchorId;
      }
    }

    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [sections, usesMarketplaceHierarchy]);

  const handleMarketplaceCategorySelect = useCallback((categoryId) => {
    if (!usesMarketplaceHierarchy) {
      scrollToSection(categoryId);
      return;
    }

    const id = Number(categoryId);
    if (!Number.isFinite(id)) {
      return;
    }

    const category = marketplaceCategoryMap.get(id);
    if (!category) {
      scrollToSection(categoryId);
      return;
    }

    const visibleChildren = Array.isArray(category.children)
      ? category.children
      : [];

    setActiveMarketplaceCategoryId(id);

    if (visibleChildren.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setPendingMarketplaceScrollId(null);
      return;
    }

    setPendingMarketplaceScrollId(id);
  }, [
    marketplaceCategoryMap,
    marketplaceSubtreeItemCountMap,
    scrollToSection,
    usesMarketplaceHierarchy,
  ]);

  const handleMarketplaceBack = useCallback(() => {
    if (!activeMarketplaceCategory) {
      setActiveMarketplaceCategoryId(null);
      return;
    }

    const parentId = Number(activeMarketplaceCategory.parent_id);
    if (Number.isFinite(parentId) && marketplaceCategoryMap.has(parentId)) {
      setActiveMarketplaceCategoryId(parentId);
    } else {
      setActiveMarketplaceCategoryId(null);
    }

    setPendingMarketplaceScrollId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeMarketplaceCategory, marketplaceCategoryMap]);

  const handleMarketplaceReset = useCallback(() => {
    setActiveMarketplaceCategoryId(null);
    setPendingMarketplaceScrollId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const clearFilters = useCallback(() => {
    setBrandFilter(null);
    setCategoryFilter(null);
    setAvailabilityFilter("all");
    setFiltersOpen(false);
  }, []);

  useEffect(() => {
    if (!pendingMarketplaceScrollId) {
      return;
    }

    const section = renderedSections.find(
      (entry) => Number(entry?.marketplaceCategoryId) === Number(pendingMarketplaceScrollId)
    );

    if (section?.anchorId) {
      requestAnimationFrame(() => {
        const element = document.getElementById(section.anchorId);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }

    setPendingMarketplaceScrollId(null);
  }, [pendingMarketplaceScrollId, renderedSections]);

  const hasLoadedBusiness = Boolean(restaurant);
  const shopName = restaurant?.name || (loading ? "Loading business..." : "Shop");
  const shopCover = normalizeMediaUrl(
    restaurant?.cover_image || restaurant?.cover || null
  );
  const shopLogo = normalizeMediaUrl(
    restaurant?.logo || restaurant?.logo_url || restaurant?.image || null
  );
  const shopVerified =
    Boolean(restaurant?.is_verified) || Boolean(restaurant?.verified);
  const shopAddress = restaurant?.address || restaurant?.description || null;
  const shopBusinessMode = hasLoadedBusiness
    ? normalizeBusinessMode(restaurant?.business_mode)
    : null;
  const shopModeLabel = hasLoadedBusiness
    ? getPublicStorefrontModeEyebrow(shopBusinessMode)
    : "STOREFRONT";
  const shopSearchPlaceholder = hasLoadedBusiness
    ? getPublicStorefrontSearchPlaceholder(shopBusinessMode)
    : "Loading business...";

  const shopSubtitle = useMemo(() => {
    if (!restaurant) return null;
    const open =
      restaurant.is_open === undefined ? true : Boolean(restaurant.is_open);
    const closes = restaurant.closing_time
      ? String(restaurant.closing_time).trim()
      : "11:00 PM";
    const status = open
      ? `Open now · Closes ${closes}`
      : getClosedStorefrontMessage(restaurant?.name, shopBusinessMode);
    return shopAddress ? `${status} · ${shopAddress}` : status;
  }, [restaurant, shopAddress, shopBusinessMode]);

  const showHomepage = !loading && !error && !isSearching;

  const topPlacementBanners = activeMarketplaceCategory
    ? bannersByPlacement.category_top
    : bannersByPlacement.homepage_top;

  const betweenPlacementBanners = activeMarketplaceCategory
    ? bannersByPlacement.category_between_sections
    : bannersByPlacement.homepage_between_sections;

  const renderedBlocks = useMemo(
    () => interleaveSectionsWithBanners(renderedSections, betweenPlacementBanners),
    [betweenPlacementBanners, renderedSections]
  );

  const sectionAfterBannersBySectionId = useMemo(() => {
    const map = new Map();

    (bannersByPlacement.section_after || []).forEach((banner) => {
      const sectionId = Number(banner?.store_section_id);
      if (!Number.isFinite(sectionId)) {
        return;
      }

      const current = map.get(sectionId) || [];
      current.push(banner);
      map.set(sectionId, current);
    });

    return map;
  }, [bannersByPlacement]);

  // Owner-configured sections mode — when the store has explicitly defined
  // sections via the dashboard, render those instead of the auto-derived
  // sections. Banners are still interleaved between them using the same
  // homepage_between_sections placement as the auto mode.
  const ownerSectionBlocks = useMemo(() => {
    if (ownerSections.length === 0) return null;
    const scopedSections = ownerSections
      .map((section) => {
        const items = Array.isArray(section.items)
          ? section.items
              .map((item) => ({
                ...item,
                image: normalizeMediaUrl(item.image || item.image_url || null),
              }))
              .filter((item) => {
                if (!activeMarketplaceDescendantIds) return true;
                const categoryId = Number(item?.marketplace_category_id);
                return Number.isFinite(categoryId) && activeMarketplaceDescendantIds.has(categoryId);
              })
          : [];

        return {
          ...section,
          anchorId: `grocery-section-owner-${section.id}`,
          items,
          onSeeAll:
            usesMarketplaceHierarchy && section.marketplace_category_id
              ? () => handleMarketplaceCategorySelect(section.marketplace_category_id)
              : null,
        };
      })
      .filter((section) => section.items.length > 0);

    return appendSectionAfterBanners(
      interleaveSectionsWithBanners(scopedSections, betweenPlacementBanners),
      sectionAfterBannersBySectionId
    );
  }, [
    activeMarketplaceDescendantIds,
    betweenPlacementBanners,
    handleMarketplaceCategorySelect,
    ownerSections,
    sectionAfterBannersBySectionId,
    usesMarketplaceHierarchy,
  ]);

  const shellTop = {
    cartBadgeCount: cart.itemCount,
    onCartPress: () => {
      if (cart.itemCount > 0) navigate(`/shop/${slug}/checkout`);
      else openDrawer();
    },
  };

  return (
    <CustomerMobileShell
      platformName={platformName}
      showTopBar={!isShareView}
      showBottomNav={!isShareView}
      showPwaInstall={!isShareView}
      topBarProps={shellTop}
      truthfulLocationLabel
      discoverLocationPrefix={deliveryTopbarCopy.prefix}
      discoverLocationEmphasis={deliveryTopbarCopy.emphasis}
      onLocationPress={() => setDeliverySheetOpen(true)}
    >
    <div
      className={`min-h-screen bg-slate-50 text-slate-900 ${
        isShareView ? "pb-6" : "pb-10"
      }`.trim()}
    >
      {isShareView ? (
        <ShareViewHeader
          restaurantName={shopName}
          coverImageUrl={shopCover}
          logoUrl={shopLogo}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder={shopSearchPlaceholder}
          onOpenCart={openDrawer}
          cartItemCount={cart.itemCount}
        />
      ) : (
        <GroceryHeader
          modeLabel={shopModeLabel}
          searchPlaceholder={shopSearchPlaceholder}
          shopName={shopName}
          shopLogo={shopLogo}
          subtitle={shopSubtitle}
          isVerified={shopVerified}
          cartItemCount={cart.itemCount}
          onOpenCart={openDrawer}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          hideCartOnMobile
        />
      )}

      {/* Hybrid tab switcher — only for hybrid mode, not in share/embed view */}
      {!isShareView && shopBusinessMode === BUSINESS_MODES.HYBRID ? (
        <HybridModeTabs slug={slug} activeTab="shop" />
      ) : null}

      {loading ? (
        <main className="mx-auto max-w-6xl px-3 py-8 sm:px-4 sm:py-10">
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-10 text-sm font-semibold text-slate-500 shadow-sm">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-[var(--color-primary)]" />
            Loading business…
          </div>
        </main>
      ) : error ? (
        <main className="mx-auto max-w-6xl px-3 py-8 sm:px-4 sm:py-10">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-5 text-center text-sm font-semibold text-rose-800 shadow-sm">
            {error}
          </div>
        </main>
      ) : (
        <>
          {!isShareView && rankedGroceryItems.length > 0 ? (
            <GroceryFilterBar
              sortMode={sortMode}
              onSortMode={setSortMode}
              sortOptions={sortOptions}
              categoryChips={categoryFilterChips}
              categoryFilter={categoryFilter}
              onCategoryFilter={setCategoryFilter}
              brandChips={availableBrands}
              brandFilter={brandFilter}
              onBrandFilter={setBrandFilter}
              availabilityFilter={availabilityFilter}
              onAvailabilityFilter={setAvailabilityFilter}
              hasUnavailableItems={hasUnavailableItems}
              hasActiveFilters={hasActiveFilters}
              activeFilterCount={activeFilterCount}
              onClearFilters={clearFilters}
              isOpen={filtersOpen}
              onToggle={() => setFiltersOpen((v) => !v)}
            />
          ) : null}

          {showResultsView ? (
            <main
              id="osdoo-start-order"
              className={`mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-5 ${
                isShareView ? "pb-5" : "pb-8"
              }`.trim()}
            >
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
                    {hasActiveFilters && !isSearching ? "Filtered" : "Results"}
                  </p>
                  <h2 className="text-lg font-black text-slate-900 sm:text-xl">
                    {filteredResults.length > 0
                      ? `${filteredResults.length} item${filteredResults.length === 1 ? "" : "s"}${isSearching ? ` for "${searchValue}"` : ""}`
                      : isSearching
                      ? `No matches for "${searchValue}"`
                      : "No items match these filters"}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isSearching && (
                    <button
                      type="button"
                      onClick={() => setSearchValue("")}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-50"
                    >
                      Clear search
                    </button>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-50"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>

              {filteredResults.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-12 text-center shadow-sm">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[var(--color-primary)]">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-7 w-7">
                      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
                      <path
                        d="M20 20l-3.5-3.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <p className="text-base font-bold text-slate-800">
                    {isSearching ? "Nothing matches that search" : "No items match these filters"}
                  </p>
                  <p className="max-w-sm text-xs leading-relaxed text-slate-500">
                    {isSearching
                      ? "Try a different keyword, or browse the homepage categories."
                      : "Try adjusting or clearing your filters to see more products."}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-1 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Clear all filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {filteredResults.map((item) => (
                    <GroceryProductCard
                      key={item.id}
                      product={item}
                      quantity={cart.getQuantity(item.id)}
                      onAdd={handleAdd}
                      onIncrease={handleIncrease}
                      onDecrease={handleDecrease}
                      currencySettings={restaurant}
                    />
                  ))}
                </div>
              )}
            </main>
          ) : (
            <>
              {!isShareView && topPlacementBanners.length > 0 && !activeMarketplaceCategory ? (
                <GroceryHeroCarousel banners={topPlacementBanners} />
              ) : null}
              <main
                id="osdoo-start-order"
                className={isShareView ? "pb-3" : "pb-12"}
              >
            {dealItems.length > 0 ? (
              <GrocerySectionRow
                id="grocery-section-deals"
                title="🔥 Deals"
                kicker="Best offers"
                items={dealItems}
                getQuantity={cart.getQuantity}
                onAdd={handleAdd}
                onIncrease={handleIncrease}
                onDecrease={handleDecrease}
                currencySettings={restaurant}
              />
            ) : null}

            {usesMarketplaceHierarchy && activeMarketplaceCategory ? (
              <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
                <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                  {activeCategoryImage && (
                    <div className="pointer-events-none absolute inset-0 select-none">
                      <img
                        src={activeCategoryImage}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover opacity-[0.07]"
                      />
                    </div>
                  )}
                  <div className="relative flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
                    {activeCategoryImage && (
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 shadow-md sm:h-16 sm:w-16">
                        <img
                          src={activeCategoryImage}
                          alt={activeMarketplaceCategory.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--color-primary)]">
                        Browsing
                      </p>
                      <h2 className="text-lg font-black leading-tight text-slate-900 sm:text-xl">
                        {activeMarketplaceCategory.name}
                      </h2>
                      {marketplaceBrowseSummary ? (
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                          {marketplaceBrowseSummary}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:gap-2">
                      <button
                        type="button"
                        onClick={handleMarketplaceBack}
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50"
                      >
                        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3 w-3">
                          <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={handleMarketplaceReset}
                        className="inline-flex items-center justify-center rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-extrabold text-slate-600 transition hover:bg-slate-200"
                      >
                        All
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {!isShareView && topPlacementBanners.length > 0 && activeMarketplaceCategory ? (
              <GroceryHeroCarousel banners={topPlacementBanners} />
            ) : null}

            <GroceryCategoryGrid
              categories={visibleCategories}
              onSelect={usesMarketplaceHierarchy ? handleMarketplaceCategorySelect : scrollToSection}
              onViewAll={usesMarketplaceHierarchy && activeMarketplaceCategory ? handleMarketplaceReset : null}
              variant={usesMarketplaceHierarchy && activeMarketplaceCategory ? "chips" : "cards"}
              activeCategoryId={activeMarketplaceCategoryId}
              eyebrow={usesMarketplaceHierarchy && activeMarketplaceCategory ? "Explore inside" : "Browse"}
              title={usesMarketplaceHierarchy && activeMarketplaceCategory ? `${activeMarketplaceCategory.name} categories` : "Shop by category"}
              description={
                usesMarketplaceHierarchy && activeMarketplaceCategory
                  ? activeMarketplaceChildren.length > 0
                    ? "Tap a subcategory to jump deeper into the store."
                    : "This category has no subcategories, so products appear below."
                  : "Start with a marketplace category to browse the grocery catalogue."
              }
            />

            {smartSections.length > 0
              ? smartSections.map((section) => (
                  <GrocerySectionRow
                    key={section.id}
                    id={section.id}
                    title={section.title}
                    kicker={section.kicker}
                    subtitle={section.subtitle}
                    items={section.items}
                    getQuantity={cart.getQuantity}
                    onAdd={handleAdd}
                    onIncrease={handleIncrease}
                    onDecrease={handleDecrease}
                    currencySettings={restaurant}
                  />
                ))
              : null}

            {ownerSectionBlocks !== null ? (
              ownerSectionBlocks.length === 0 ? (
                activeMarketplaceCategory ? (
                  <EmptyCategoryPlaceholder
                    categoryName={activeMarketplaceCategory.name}
                    onBack={handleMarketplaceBack}
                    onReset={handleMarketplaceReset}
                  />
                ) : (
                  <EmptyCatalogPlaceholder isShareView={isShareView} />
                )
              ) : (
                ownerSectionBlocks.map((block) =>
                  block.type === "banner" ? (
                    <InlineStoreBanner key={block.key} banner={block.banner} />
                  ) : (
                    <OwnerSectionBlock
                      key={block.section.id}
                      section={block.section}
                      cart={cart}
                      onAdd={handleAdd}
                      onIncrease={handleIncrease}
                      onDecrease={handleDecrease}
                      restaurant={restaurant}
                    />
                  )
                )
              )
            ) : renderedSections.length === 0 ? (
              activeMarketplaceCategory ? (
                <EmptyCategoryPlaceholder
                  categoryName={activeMarketplaceCategory.name}
                  onBack={handleMarketplaceBack}
                  onReset={handleMarketplaceReset}
                />
              ) : (
                <EmptyCatalogPlaceholder isShareView={isShareView} />
              )
            ) : (
              renderedBlocks.map((block, index) =>
                block.type === "banner" ? (
                  <InlineStoreBanner
                    key={block.key}
                    banner={block.banner}
                  />
                ) : (
                  <GrocerySectionRow
                    key={block.section.id}
                    id={block.section.anchorId || `grocery-section-${block.section.id}`}
                    title={block.section.title}
                    kicker={block.section.kicker || (index === 0 ? "Featured" : undefined)}
                    items={block.section.items}
                    getQuantity={cart.getQuantity}
                    onAdd={handleAdd}
                    onIncrease={handleIncrease}
                    onDecrease={handleDecrease}
                    currencySettings={restaurant}
                    onSeeAll={
                      usesMarketplaceHierarchy && block.section.marketplaceCategoryId
                        ? () => handleMarketplaceCategorySelect(block.section.marketplaceCategoryId)
                        : undefined
                    }
                  />
                )
              )
            )}
              </main>
            </>
          )}
        </>
      )}

      <CartDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        items={cart.items}
        total={cart.total}
        onIncrease={cart.increaseQty}
        onDecrease={cart.decreaseQty}
        onRemove={cart.removeItem}
        onClear={cart.clearCart}
        onCheckout={goToCheckout}
        currencySettings={restaurant}
      />
      <DeliveryLocationSheet
        isOpen={deliverySheetOpen}
        onClose={() => setDeliverySheetOpen(false)}
        savedAddresses={isCustomer ? savedAddresses : []}
        requireReceiverPhone={!isCustomer}
        mapPickerEnabled={mapPickerPolicy.enabled}
        googleMapsApiKey={mapPickerPolicy.apiKey}
        mapConfigured={mapPickerPolicy.configured}
        mapFallbackCenter={
          Number.isFinite(Number(restaurant?.store_lat)) &&
          Number.isFinite(Number(restaurant?.store_lng))
            ? {
                lat: Number(restaurant.store_lat),
                lng: Number(restaurant.store_lng),
              }
            : null
        }
      />
    </div>
    </CustomerMobileShell>
  );
}
