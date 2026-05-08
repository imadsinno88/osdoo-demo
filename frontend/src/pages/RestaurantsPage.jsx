import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { getAccountAddresses } from "../services/accountService";
import VerifiedBadge from "../components/VerifiedBadge";
import DiscoverAccountMenu from "../components/DiscoverAccountMenu";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import { getPublicPlatformSettings } from "../services/platformSettingsService";
import {
  MARKETPLACE_CATEGORIES,
  matchesMarketplaceCategory,
} from "../utils/marketplaceCategories";
import {
  readCachedBrowserPointForDiscover,
  getDiscoverLocationParts,
  getDiscoverLocationSortHint,
} from "../utils/discoverLocation";
import { getRestaurantGeopoint, haversineDistanceKm } from "../utils/haversineKm";
import { normalizeBusinessMode } from "../utils/businessMode";
import { getLoadErrorMessage } from "../utils/loadErrors";
import { PageErrorPanel, PageRefreshErrorBanner } from "../components/PageLoadState";
import { normalizeMediaUrl } from "../utils/mediaUrl";
import { useCustomerCheckoutContext } from "../hooks/useCustomerCheckoutContext";
import { useDeliveryLocation } from "../context/DeliveryLocationContext";
import { getDeliveryLocationTopbarCopy } from "../utils/deliveryLocationStorage";
import DeliveryLocationSheet from "../components/delivery/DeliveryLocationSheet";
import { resolveMapPickerPolicy } from "../utils/mapPolicy";

/* ═══════════════════════════════════════════════════════════════════
   Raw data accessors
   ═══════════════════════════════════════════════════════════════════ */

function getImage(restaurant) {
  return normalizeMediaUrl(
    restaurant?.logo || restaurant?.logo_url || restaurant?.image || null
  );
}

function getCoverImage(restaurant) {
  return normalizeMediaUrl(restaurant?.cover_image || restaurant?.cover || null);
}

function getInitial(name) {
  return (name || "R").charAt(0).toUpperCase();
}

function normalizeRestaurantsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.restaurants)) return payload.restaurants;
  if (Array.isArray(payload?.data?.restaurants)) return payload.data.restaurants;
  return [];
}

function formatDistanceAwayLabel(km) {
  if (km == null || !Number.isFinite(km)) return null;
  return `${km.toFixed(1)} km away`;
}

/**
 * Marketplace ordering first (sponsored / featured / priority), then distance
 * when both rows have a known km; stable id tiebreak.
 */
function compareMarketplaceThenDistance(a, b) {
  const as = a.meta.isSponsored ? 1 : 0;
  const bs = b.meta.isSponsored ? 1 : 0;
  if (as !== bs) return bs - as;
  const af = a.meta.isFeatured ? 1 : 0;
  const bf = b.meta.isFeatured ? 1 : 0;
  if (af !== bf) return bf - af;
  const ap = Number(a.meta.listingPriority) || 0;
  const bp = Number(b.meta.listingPriority) || 0;
  if (ap !== bp) return bp - ap;
  const da = a.distanceKm;
  const db = b.distanceKm;
  if (da != null && db != null && Number.isFinite(da) && Number.isFinite(db)) {
    if (da !== db) return da < db ? -1 : 1;
  } else if (da != null && db == null) return -1;
  else if (db != null && da == null) return 1;
  return (Number(a.restaurant?.id) || 0) - (Number(b.restaurant?.id) || 0);
}

/* ═══════════════════════════════════════════════════════════════════
   Marketplace meta — business type / featured / sponsored / routing
   Business type: backend `business_mode`, optional `type`, and store subtype
   only (no name/description keyword guessing; see `normalizeBusinessMode`).
   ═══════════════════════════════════════════════════════════════════ */

/**
 * High-level card type for routing, copy, and category matching.
 * Maps API `business_mode` (restaurant|grocery|store|hybrid), optional `type`,
 * and `store_type` for legacy rows only.
 * @param {Record<string, unknown> | null | undefined} restaurant
 * @returns {"restaurant"|"grocery"|"store"|"hybrid"}
 */
function resolveBusinessTypeRaw(restaurant) {
  if (!restaurant) return "restaurant";

  const hasMode = String(restaurant.business_mode ?? "").trim() !== "";
  const mode = hasMode ? normalizeBusinessMode(restaurant.business_mode) : null;
  const legacyType = String(restaurant.type || "").trim();
  const t = normalizeBusinessMode(legacyType);
  const hasStoreType =
    String(restaurant.store_type ?? restaurant.storeType ?? "").trim() !== "";

  if (hasMode) {
    if (mode === "grocery") return "grocery";
    if (mode === "store") return "store";
    if (mode === "hybrid") return "hybrid";
    if (hasStoreType) return "store";
    if (mode === "restaurant") return "restaurant";
  } else {
    if (t === "grocery") return "grocery";
    if (t === "store") return "store";
    if (t === "hybrid") return "hybrid";
    if (hasStoreType) return "store";
  }
  return "restaurant";
}

function resolveTypeLabel(type) {
  if (type === "grocery") return "Grocery";
  if (type === "store") return "Store";
  if (type === "hybrid") return "Restaurant + Grocery";
  return "Restaurant";
}

function resolveDetailRoute(restaurant, type) {
  const slug = restaurant?.slug || restaurant?.id;
  if (type === "grocery" || type === "store") return `/shop/${slug}`;
  return `/menu/${slug}`;
}

function resolveIsFeatured(restaurant) {
  if (restaurant?.featured_active !== undefined) {
    return Boolean(restaurant.featured_active);
  }
  if (restaurant?.is_featured !== undefined) {
    return Boolean(restaurant.is_featured);
  }
  return false;
}

function resolveIsSponsored(restaurant) {
  if (restaurant?.sponsored_active !== undefined) {
    return Boolean(restaurant.sponsored_active);
  }
  if (restaurant?.is_sponsored !== undefined) {
    return Boolean(restaurant.is_sponsored);
  }
  return false;
}

function resolveListingMeta(restaurant) {
  const type = resolveBusinessTypeRaw(restaurant);
  return {
    type,
    typeLabel: resolveTypeLabel(type),
    detailRoute: resolveDetailRoute(restaurant, type),
    isFeatured: resolveIsFeatured(restaurant),
    isSponsored: resolveIsSponsored(restaurant),
    isVerified: Boolean(restaurant?.is_verified || restaurant?.verified),
    listingPriority: Number.isFinite(Number(restaurant?.listing_priority))
      ? Number(restaurant.listing_priority)
      : 0,
  };
}

function parseTimeToMinutes(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function getRestaurantLocalMinutes(restaurant, date = new Date()) {
  const timezone =
    restaurant?.timezone ||
    restaurant?.time_zone ||
    restaurant?.restaurant_timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    }).formatToParts(date);

    const hours = Number(parts.find((part) => part.type === "hour")?.value);
    const minutes = Number(parts.find((part) => part.type === "minute")?.value);

    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      return hours * 60 + minutes;
    }
  } catch (error) {
    console.warn("Failed to resolve restaurant local time:", error);
  }

  return date.getHours() * 60 + date.getMinutes();
}

function getEffectiveRestaurantOpenState(restaurant, now = new Date()) {
  const openingMinutes = parseTimeToMinutes(restaurant?.opening_time);
  const closingMinutes = parseTimeToMinutes(restaurant?.closing_time);

  if (openingMinutes == null || closingMinutes == null) {
    return Boolean(restaurant?.is_open_now);
  }

  const currentMinutes = getRestaurantLocalMinutes(restaurant, now);

  if (openingMinutes === closingMinutes) return true;

  if (openingMinutes < closingMinutes) {
    return currentMinutes >= openingMinutes && currentMinutes <= closingMinutes;
  }

  return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
}

/**
 * Presentational CTA label resolver. Reads `meta.type` + `isOpen`, and
 * optionally a `hasPromo` override — promo listings always read as
 * "Get Deal" regardless of their type so the commercial signal is
 * unambiguous.
 */
function resolveCtaLabel(type, isOpen, hasPromo = false) {
  if (hasPromo) return "Get Deal";
  if (type === "grocery" || type === "store")
    return isOpen ? "Open Shop" : "View Shop";
  return isOpen ? "Open Menu" : "View Menu";
}

function resolveCardMetaLine(restaurant, meta, isOpen) {
  const typePart = meta?.typeLabel || "Restaurant";
  const cityPart = String(restaurant?.city || "").trim();
  return `${typePart}${cityPart ? ` · ${cityPart}` : ""} · ${
    isOpen ? "Open now" : "Closed"
  }`;
}

/* ═══════════════════════════════════════════════════════════════════
   Commerce signal resolvers (rating / ETA / price level / tags)
   ───────────────────────────────────────────────────────────────────
   Real API fields only. When a field is missing, return null (or [] for
   tags) — no hash-based or synthetic stand-ins. UI hides empty signals.
   ═══════════════════════════════════════════════════════════════════ */

function resolveRating(restaurant) {
  const raw =
    restaurant?.rating ??
    restaurant?.avg_rating ??
    restaurant?.average_rating ??
    restaurant?.rating_avg;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0 && num <= 5) return num;
  return null;
}

function resolveReviewCount(restaurant) {
  const raw = restaurant?.reviews_count ?? restaurant?.rating_count;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0) return Math.floor(num);
  return null;
}

function resolveRatingFromApiMap(restaurant, ratingByRestaurantId) {
  const id = String(restaurant?.id ?? "");
  const stats = id ? ratingByRestaurantId?.[id] : null;
  const avg = Number(stats?.avg_rating);
  const count = Number(stats?.reviews_count);
  return {
    rating: Number.isFinite(avg) && avg > 0 ? avg : resolveRating(restaurant),
    reviewCount: Number.isFinite(count) && count >= 0 ? Math.floor(count) : resolveReviewCount(restaurant),
  };
}

function formatReviewCount(count) {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}

function resolveDeliveryWindow(restaurant) {
  const raw = restaurant?.delivery_time ?? restaurant?.eta;
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (Number.isFinite(Number(raw)) && Number(raw) > 0) {
    const n = Math.round(Number(raw));
    return `${n} min`;
  }
  return null;
}

function resolvePriceLevel(restaurant) {
  const raw = restaurant?.price_level ?? restaurant?.price_range;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (
      trimmed &&
      Array.from(trimmed).every((char) => char.charCodeAt(0) === 36)
    ) {
      return "$".repeat(Math.min(4, Math.max(1, trimmed.length)));
    }
  }
  if (Number.isFinite(Number(raw)) && Number(raw) > 0 && Number(raw) <= 4) {
    return "$".repeat(Math.min(4, Math.max(1, Math.round(Number(raw)))));
  }
  return null;
}

function resolveTags(restaurant) {
  const raw = restaurant?.tags ?? restaurant?.marketplace_tags;
  if (Array.isArray(raw) && raw.length) {
    return raw
      .map((t) => (typeof t === "string" ? t.trim() : String(t ?? "").trim()))
      .filter(Boolean)
      .slice(0, 8);
  }
  return [];
}

/**
 * Weak-description filter: too short, too few words, or low-quality / placeholder
 * patterns. Used only to decide whether backend `description` is shown; weak
 * copy is not replaced with anything else.
 */
const WEAK_DESCRIPTION_PATTERNS = [
  /^we\s+love\b/i,
  /^welcome\b/i,
  /^(the\s+)?best(\s+in)?\b/i,
  /^coming\s+soon\b/i,
  /^hello\b/i,
  /^hi\b/i,
  /^test\b/i,
  /^(restaurant|grocery|shop|store|food|place)s?$/i,
  /^n\/a$/i,
  /^tbd$/i,
  /^none$/i,
  /^\.+$/,
  /^-+$/,
];

function isDescriptionWeak(raw) {
  const desc = String(raw || "").trim();
  if (desc.length < 15) return true;

  const wordCount = desc.split(/\s+/).filter(Boolean).length;
  if (wordCount < 3) return true;

  for (const pattern of WEAK_DESCRIPTION_PATTERNS) {
    if (pattern.test(desc)) return true;
  }

  return false;
}

function resolveCardCopy(restaurant) {
  const existing = String(restaurant?.description || "").trim();
  if (existing && !isDescriptionWeak(existing)) return existing;
  return null;
}

/**
 * Build the ordered source list for a listing cover image.
 *
 *   1. real backend cover when present
 *   2. type-specific local fallback under /images/marketplace/fallbacks/
 *   3. nothing — the ListingCover component renders a neutral initial tile
 *
 * Keeping the chain type-aware prevents grocery/restaurant cards from
 * collapsing to a gray square when a listing owner has not uploaded a cover
 * yet. Paths live in Vite's `public/` folder so a real asset drop requires
 * zero code changes.
 */
function resolveCoverSources(coverImage, type) {
  const sources = [];
  if (coverImage) sources.push(coverImage);

  if (type === "grocery") {
    sources.push("/images/marketplace/fallbacks/grocery-cover.webp");
  } else if (type === "store") {
    sources.push("/images/marketplace/fallbacks/shop-cover.webp");
  } else {
    sources.push("/images/marketplace/fallbacks/restaurant-cover.webp");
  }

  return sources;
}

/* ═══════════════════════════════════════════════════════════════════
   Promotion resolver — backend-sourced only
   ───────────────────────────────────────────────────────────────────
   No hash-based or synthetic promos. When no promo fields exist on the
   listing payload, returns EMPTY_PROMOTION (hasPromo: false).
   ═══════════════════════════════════════════════════════════════════ */

const EMPTY_PROMOTION = Object.freeze({
  hasPromo: false,
  discount: null,
  label: null,
  type: null,
});

function resolvePromotion(restaurant) {
  // 1. Discount percent from API
  const rawDiscount = Number(
    restaurant?.discount_percent ??
      restaurant?.promo_discount ??
      restaurant?.discount
  );
  if (Number.isFinite(rawDiscount) && rawDiscount > 0 && rawDiscount <= 100) {
    const discount = Math.round(rawDiscount);
    return {
      hasPromo: true,
      discount,
      label: `${discount}% OFF`,
      type: "discount",
    };
  }

  // 2. Free delivery flags from API
  if (restaurant?.free_delivery || restaurant?.has_free_delivery) {
    return {
      hasPromo: true,
      discount: null,
      label: "Free Delivery",
      type: "free_delivery",
    };
  }

  // 3. Custom promo label from API
  const promoLabel = String(restaurant?.promo_label || "").trim();
  if (promoLabel) {
    return {
      hasPromo: true,
      discount: null,
      label: promoLabel,
      type: "highlight",
    };
  }

  return EMPTY_PROMOTION;
}

/* ═══════════════════════════════════════════════════════════════════
   Inline icons — no extra deps.
   ═══════════════════════════════════════════════════════════════════ */

function IconPin({ className = "h-4 w-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function IconSearch({ className = "h-5 w-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function IconArrow({ className = "h-4 w-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m13 5 7 7-7 7" />
    </svg>
  );
}

function IconStar({ className = "h-3 w-3" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M10 1l2.39 5.96L19 8.14l-4.78 4.17L15.45 19 10 15.5 4.55 19l1.23-6.69L1 8.14l6.61-1.18L10 1z" />
    </svg>
  );
}

function IconClock({ className = "h-3.5 w-3.5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconBolt({ className = "h-3 w-3" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Presentational atoms
   ═══════════════════════════════════════════════════════════════════ */

function SponsoredBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-950 shadow-sm">
      <IconStar />
      Sponsored
    </span>
  );
}

function FeaturedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-sm">
      <IconStar />
      Featured
    </span>
  );
}

function OpenPill({ isOpen }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold shadow-sm ${
        isOpen ? "text-emerald-700" : "text-amber-700"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isOpen ? "bg-emerald-500" : "bg-amber-500"
        }`}
      />
      {isOpen ? "Open" : "Closed"}
    </span>
  );
}

function RatingPill({ rating, reviewCount, variant = "dark" }) {
  if (rating == null || !Number.isFinite(rating)) return null;
  // Dark variant sits well on image overlays; light variant sits on
  // white card bodies. Same compact layout either way.
  const base =
    "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold";
  const skin =
    variant === "dark"
      ? "bg-black/60 text-white backdrop-blur-sm"
      : "bg-slate-50 text-slate-900";
  return (
    <span className={`${base} ${skin}`}>
      <IconStar className="h-3 w-3 text-amber-400" />
      {rating.toFixed(1)}
      {typeof reviewCount === "number" && reviewCount > 0 ? (
        <span
          className={`ml-0.5 font-semibold ${
            variant === "dark" ? "text-white/75" : "text-slate-400"
          }`}
        >
          ({formatReviewCount(reviewCount)})
        </span>
      ) : null}
    </span>
  );
}

function TypePill({ type, label }) {
  const base =
    "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold";
  if (type === "grocery") {
    return (
      <span className={`${base} border-emerald-100 bg-emerald-50 text-emerald-700`}>
        {label}
      </span>
    );
  }
  if (type === "hybrid") {
    return (
      <span className={`${base} border-[var(--color-primary)]/20 bg-[var(--color-primary)]/10 text-[var(--color-primary)]`}>
        {label}
      </span>
    );
  }
  if (type === "store") {
    return (
      <span className={`${base} border-violet-100 bg-violet-50 text-violet-800`}>
        {label}
      </span>
    );
  }
  return (
    <span className={`${base} border-slate-200 bg-slate-50 text-slate-600`}>
      {label}
    </span>
  );
}

function TagChip({ label }) {
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
      {label}
    </span>
  );
}

/**
 * DealBadge — promo indicator used on listing cards. Shares the red-primary
 * palette but keeps its own iconography (bolt) so it is visually distinct
 * from SponsoredBadge / FeaturedBadge when they stack in the same corner.
 */
function DealBadge({ label }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-sm">
      <IconBolt />
      {label}
    </span>
  );
}

/**
 * Neutral monochrome fallback icon for a category tile. Never uses emoji —
 * the fallback tile should read as a quiet, professional placeholder even
 * if the user has not dropped real artwork yet.
 */
function CategoryFallbackIcon({ categoryId, className = "h-8 w-8" }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (categoryId) {
    case "burger":
    case "pizza":
    case "chicken":
      // Fork + knife
      return (
        <svg {...common}>
          <path d="M7 3v8a2 2 0 0 0 2 2v8" />
          <path d="M5 3v4" />
          <path d="M9 3v4" />
          <path d="M16 21v-7a3 3 0 1 1 0-6c2 0 3 1 3 3v10" />
        </svg>
      );
    case "grocery":
      // Shopping bag
      return (
        <svg {...common}>
          <path d="M6 7h12l-1 13H7L6 7z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </svg>
      );
    case "shops":
      // Storefront
      return (
        <svg {...common}>
          <path d="M3 7l1.5-3h15L21 7" />
          <path d="M4 7v13h16V7" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case "all":
    default:
      // Minimal grid mark
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
  }
}

/**
 * CategoryImage — renders a category tile image with a strict fallback
 * chain:
 *    1. category.customImage   (super-admin, future-backend)
 *    2. category.fallbackImage (local bundled asset)
 *    3. neutral monochrome SVG icon on a soft slate gradient — never emoji.
 *
 * Any image that fails to load transparently steps the chain forward.
 */
function CategoryCardImage({ image, categoryKey, categoryName }) {
  const [failed, setFailed] = useState(false);
  if (!image || failed) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
        <CategoryFallbackIcon
          categoryId={categoryKey}
          className="h-7 w-7 text-slate-400 sm:h-8 sm:w-8"
        />
      </div>
    );
  }
  return (
    <img
      src={image}
      alt={categoryName || ""}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

/**
 * ListingCover — renders a listing cover image with a strict fallback
 * chain:
 *    1. real backend `cover` / `cover_image`
 *    2. type-specific local cover fallback (grocery / restaurant / shop)
 *    3. neutral initial tile — reached only if every image 404s.
 *
 * Keeps the marketplace visually image-first even for listings whose
 * owners have not uploaded a cover yet.
 */
function ListingCover({
  coverImage,
  type,
  name,
  className,
  fallbackTextClassName = "text-5xl",
}) {
  const sources = useMemo(
    () => resolveCoverSources(coverImage, type),
    [coverImage, type]
  );
  const [index, setIndex] = useState(0);

  // Reset cursor if the source list changes (e.g. coverImage updates).
  useEffect(() => {
    setIndex(0);
  }, [sources]);

  const src = sources[index];

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300 font-black text-slate-400">
        <span className={fallbackTextClassName}>{getInitial(name)}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || ""}
      loading="lazy"
      decoding="async"
      onError={() => setIndex((i) => i + 1)}
      className={className}
    />
  );
}

/**
 * Single marketplace listing shell: image (h-40) + overlay (name, type) +
 * meta (distance, open/closed) + CTA. Used for Discover / grid / carousels.
 */
function UnifiedMarketplaceCardBody({
  restaurant,
  meta,
  isOpen,
  coverImage,
  ctaLabel,
  distLabel = null,
  showBadges = null,
  showVerifiedInOverlay = false,
  betweenMetaAndAction = null,
  variant = "default",
}) {
  const isFeatured = variant === "featured";
  return (
    <>
      <div
        className={`relative w-full overflow-hidden bg-gray-200 ${
          isFeatured ? "h-48 rounded-t-2xl sm:h-52 lg:h-56" : "h-44 rounded-t-xl sm:h-48 lg:h-52"
        }`}
      >
        <ListingCover
          coverImage={coverImage}
          type={meta.type}
          name={restaurant.name}
          className="h-full w-full object-cover object-[center_20%]"
          fallbackTextClassName="text-3xl"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"
          aria-hidden
        />
        {showBadges ? (
          <div className="absolute left-2 top-2 z-10 flex max-w-[85%] flex-wrap items-start gap-1">
            {showBadges}
          </div>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-3.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3
              className={`min-w-0 flex-1 font-extrabold leading-tight drop-shadow-sm ${
                isFeatured ? "text-base" : "text-sm"
              }`}
            >
              <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                <span className="line-clamp-2 min-w-0">{restaurant.name}</span>
                {showVerifiedInOverlay && meta.isVerified ? (
                  <VerifiedBadge className="shrink-0 scale-90" />
                ) : null}
              </span>
            </h3>
          </div>
          <p className="mt-0.5 text-xs font-semibold text-white/95">
            {meta.typeLabel}
          </p>
        </div>
      </div>
      <div className={`bg-white ${isFeatured ? "p-4 lg:p-5" : "p-3.5 lg:p-4"}`}>
        <div className="flex items-center justify-between gap-2 text-sm text-gray-500">
          {distLabel ? (
            <span className="max-w-[60%] truncate rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-600">
              {distLabel}
            </span>
          ) : (
            <span className="text-xs text-gray-400">—</span>
          )}
          <span
            className={`shrink-0 text-xs font-bold ${
              isOpen ? "text-emerald-600" : "text-amber-600"
            }`}
          >
            {isOpen ? "Open" : "Closed"}
          </span>
        </div>
        {betweenMetaAndAction ? (
          <div className="mt-2 space-y-2 text-xs text-slate-600">
            {betweenMetaAndAction}
          </div>
        ) : null}
        <div className="mt-3 flex justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 py-2 text-sm font-extrabold text-white shadow-sm transition group-hover:bg-[var(--color-secondary)]">
            {ctaLabel}
            <IconArrow className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Promotions UI — HeroPromoBanner + PromoCarousel
   ═══════════════════════════════════════════════════════════════════ */

function normalizePromoBannersFromSettings(settings) {
  if (!settings?.showHeroPromo) return [];

  const rows = Array.isArray(settings?.promoBanners) ? settings.promoBanners : [];
  const cleaned = rows
    .map((row, index) => {
      const image = normalizeMediaUrl(String(row?.image || "").trim());
      const title = String(row?.title || "").trim();
      const subtitle = String(row?.subtitle || "").trim();
      const ctaText = String(row?.cta_text || row?.ctaText || "").trim();
      const ctaLink = String(row?.cta_link || row?.ctaLink || "").trim();
      const active = row?.active !== false;
      const orderRaw = Number(row?.order ?? row?.sort_order ?? row?.sortOrder ?? index + 1);
      const order = Number.isFinite(orderRaw) ? orderRaw : index + 1;
      if (!active || (!image && !title && !subtitle)) return null;
      return {
        id: String(row?.id || `banner-${index + 1}`),
        image,
        title,
        subtitle,
        ctaText,
        ctaLink,
        order,
      };
    })
    .filter(Boolean);

  if (cleaned.length > 0) {
    return cleaned.sort((a, b) => a.order - b.order);
  }

  if (
    !settings?.heroPromoImage &&
    !settings?.heroPromoTitle &&
    !settings?.heroPromoSubtitle
  ) {
    return [];
  }

  return [
    {
      id: "legacy-hero-banner",
      image: normalizeMediaUrl(settings.heroPromoImage || ""),
      title: settings.heroPromoTitle || settings.heroPromoLabel || "",
      subtitle:
        settings.heroPromoSubtitle ||
        "On selected restaurants and shops — this week only.",
      ctaText: settings.heroPromoCtaText || "Explore deals",
      ctaLink: settings.heroPromoCtaTarget || "#promo-carousel",
      order: 1,
    },
  ];
}

function PromoBannerSlide({ banner, onExplore }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = normalizeMediaUrl(String(banner?.image || "").trim());
  const title = banner?.title || "Today's local marketplace highlights";
  const subtitle =
    banner?.subtitle || "Discover active offers from restaurants and shops.";
  const ctaText = banner?.ctaText || "Explore now";
  const ctaTarget = banner?.ctaLink || "#promo-carousel";
  const isExternalTarget = /^https?:\/\//i.test(ctaTarget);

  function handleCta(e) {
    if (isExternalTarget) return;
    if (typeof ctaTarget === "string" && ctaTarget.startsWith("#")) {
      e.preventDefault();
      const id = ctaTarget.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    e.preventDefault();
    if (onExplore) onExplore();
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-md" style={{ minHeight: "clamp(200px, 28vw, 340px)" }}>
      {image && !imageFailed ? (
        <img
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-[center_30%] sm:object-center"
        />
      ) : null}

      {!image || imageFailed ? (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700" />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/10" />
      <div className="relative flex h-full flex-col justify-end gap-2 p-5 sm:p-6 lg:p-8" style={{ minHeight: "clamp(200px, 28vw, 340px)" }}>
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white backdrop-blur-sm">
          <IconBolt className="h-2.5 w-2.5" />
          Promotion
        </span>
        <h2 className="line-clamp-2 text-xl font-black leading-tight tracking-tight text-white sm:text-2xl lg:text-3xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="line-clamp-2 text-sm text-white/90 sm:text-base">
            {subtitle}
          </p>
        ) : null}
        <a
          href={isExternalTarget ? ctaTarget : "#"}
          target={isExternalTarget ? "_blank" : undefined}
          rel={isExternalTarget ? "noopener noreferrer" : undefined}
          onClick={handleCta}
          className="group/promo mt-2 inline-flex w-fit items-center justify-center gap-1.5 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)]"
        >
          {ctaText}
          <IconArrow className="h-3.5 w-3.5 transition-transform duration-200 group-hover/promo:translate-x-0.5" />
        </a>
      </div>
    </div>
  );
}

function PromoBannerSlider({ banners, onExplore }) {
  const list = Array.isArray(banners) ? banners : [];
  const hasMultiple = list.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [list.length]);

  useEffect(() => {
    if (!hasMultiple) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % list.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [hasMultiple, list.length]);

  if (list.length === 0) return null;

  const current = list[activeIndex] || list[0];

  return (
    <section aria-label="Marketplace promotions" className="mt-6">
      <PromoBannerSlide banner={current} onExplore={onExplore} />
      {hasMultiple ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {list.map((banner, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={banner.id || `dot-${index}`}
                  type="button"
                  aria-label={`View banner ${index + 1}`}
                  onClick={() => setActiveIndex(index)}
                  className={`h-2.5 rounded-full transition-all ${
                    active ? "w-7 bg-slate-900" : "w-2.5 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous banner"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + list.length) % list.length)
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
            >
              <IconArrow className="h-3.5 w-3.5 rotate-180" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              onClick={() => setActiveIndex((prev) => (prev + 1) % list.length)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
            >
              <IconArrow className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Horizontal promo carousel. Accepts up to 6 pre-filtered listings that
 * already resolved a promotion. Each card reuses the same `ListingCover`
 * fallback system so it stays image-first even for owners without a real
 * cover uploaded yet.
 */
function PromoCarousel({ items, scheduleNow, title, subtitle, distanceById }) {
  if (!items || items.length === 0) return null;

  const effectiveTitle = title || "Offers you can grab now";
  const effectiveSubtitle = subtitle || "Today\u2019s deals";

  return (
    <section aria-label="Deals and offers" className="mt-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {effectiveSubtitle}
          </span>
          <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
            {effectiveTitle}
          </h2>
        </div>
      </div>

      <div
        className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {items.map(({ restaurant, meta, promotion }, dealIdx) => {
          const coverImage = getCoverImage(restaurant);
          const isOpen = getEffectiveRestaurantOpenState(
            restaurant,
            new Date(scheduleNow)
          );
          const distKm = distanceById?.get?.(restaurant.id);
          const distLabel =
            distKm != null && Number.isFinite(distKm)
              ? formatDistanceAwayLabel(distKm)
              : null;
          const dealVariant = dealIdx === 0 ? "featured" : "default";
          return (
            <Link
              key={`promo-${restaurant.id}`}
              to={meta.detailRoute}
              style={{ scrollSnapAlign: "start" }}
              className={`group flex w-[220px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-white transition hover:border-slate-300 hover:shadow-lg sm:w-56 ${
                dealVariant === "featured"
                  ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                  : "border-slate-200/80 shadow-md"
              }`}
            >
              <UnifiedMarketplaceCardBody
                restaurant={restaurant}
                meta={meta}
                isOpen={isOpen}
                coverImage={coverImage}
                ctaLabel="Get Deal"
                distLabel={distLabel}
                showBadges={<DealBadge label={promotion.label} />}
                showVerifiedInOverlay={Boolean(meta.isVerified)}
                variant={dealVariant}
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Page
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Safely resolve the public marketplace settings with backward-compatible
 * defaults. Any missing field (e.g. when the platform hasn't migrated yet)
 * is filled in with the value the page used before this control center
 * existed, so the UI keeps looking identical until an admin tweaks it.
 */
function resolveMarketplaceSettings(platformSettings) {
  const ps = platformSettings || {};
  return {
    enabled: ps.public_marketplace_enabled !== false,
    heading: String(ps.public_marketplace_heading || "").trim(),
    subheading: String(ps.public_marketplace_subheading || "").trim(),
    searchPlaceholder: String(ps.public_marketplace_search_placeholder || "").trim(),
    showLocationLabel: ps.public_marketplace_show_location_label !== false,
    showCategories: ps.public_marketplace_show_categories !== false,
    categoryOrder: Array.isArray(ps.public_marketplace_category_order)
      ? ps.public_marketplace_category_order
      : [],
    showHeroPromo: ps.public_marketplace_show_hero_promo !== false,
    heroPromoLabel: String(ps.public_marketplace_hero_promo_label || "").trim(),
    heroPromoTitle: String(ps.public_marketplace_hero_promo_title || "").trim(),
    heroPromoSubtitle: String(
      ps.public_marketplace_hero_promo_subtitle || ""
    ).trim(),
    heroPromoCtaText: String(ps.public_marketplace_hero_promo_cta_text || "").trim(),
    heroPromoCtaTarget: String(
      ps.public_marketplace_hero_promo_cta_target || ""
    ).trim(),
    heroPromoImage: String(ps.public_marketplace_hero_promo_image || "").trim(),
    promoBanners: Array.isArray(ps.promo_banners)
      ? ps.promo_banners
      : Array.isArray(ps.public_marketplace_promo_banners)
      ? ps.public_marketplace_promo_banners
      : [],
    discoverCategories: Array.isArray(ps.discover_categories)
      ? ps.discover_categories
      : [],
    discoverSections: Array.isArray(ps.discover_sections)
      ? ps.discover_sections
      : [],
    showDealsCarousel: ps.public_marketplace_show_deals_carousel !== false,
    dealsTitle: String(ps.public_marketplace_deals_title || "").trim(),
    dealsSubtitle: String(ps.public_marketplace_deals_subtitle || "").trim(),
    dealsLimit: (() => {
      const raw = Number(ps.public_marketplace_deals_limit);
      if (!Number.isFinite(raw) || raw < 1) return 6;
      if (raw > 24) return 24;
      return Math.floor(raw);
    })(),
    showFeaturedSection: ps.public_marketplace_show_featured_section !== false,
    showSponsoredSection: ps.public_marketplace_show_sponsored_section !== false,
    showRating: ps.public_marketplace_show_rating !== false,
    showReviewCount: ps.public_marketplace_show_review_count !== false,
    showDeliveryTime: ps.public_marketplace_show_delivery_time !== false,
    showPriceLevel: ps.public_marketplace_show_price_level !== false,
    showTags: ps.public_marketplace_show_tags !== false,
    showStats: ps.show_public_restaurants_stats !== false,
    enableMapPicker: ps.enable_map_picker === true,
    googleMapsApiKey: String(ps.google_maps_api_key || "").trim(),
  };
}

const DEFAULT_MARKETPLACE_SETTINGS = resolveMarketplaceSettings({});

function normalizeDiscoverCategories(categories) {
  if (!Array.isArray(categories)) return [];
  return categories
    .map((row, index) => ({
      id: String(row?.id || `cat-${index + 1}`),
      key: String(row?.key || "").trim(),
      name: String(row?.name || "").trim(),
      image: normalizeMediaUrl(String(row?.image || "").trim()),
      active: row?.active !== false,
      order: Number.isFinite(Number(row?.order)) ? Number(row.order) : index + 1,
    }))
    .filter((row) => row.key && row.name && row.active)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function applyCategoryOrder(categories, order) {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  if (!Array.isArray(order) || order.length === 0) return categories;

  const byId = new Map(categories.map((c) => [String(c.key), c]));
  const seen = new Set();
  const output = [];

  for (const raw of order) {
    const key = String(raw || "").trim();
    if (!key || seen.has(key)) continue;
    const category = byId.get(key);
    if (category) {
      output.push(category);
      seen.add(key);
    }
  }

  for (const category of categories) {
    const key = String(category.key);
    if (!seen.has(key)) output.push(category);
  }

  return output;
}

function normalizeDiscoverSections(sections) {
  if (!Array.isArray(sections)) return [];
  const allowedTypes = new Set([
    "featured",
    "restaurants",
    "stores",
    "grocery",
    "hybrid",
    "custom",
  ]);
  const allowedStyles = new Set(["carousel", "grid", "compact"]);
  return sections
    .map((row, index) => {
      const rawType = String(row?.type || "featured")
        .trim()
        .toLowerCase();
      const type =
        rawType === "store"
          ? "stores"
          : rawType === "markets"
          ? "grocery"
          : allowedTypes.has(rawType)
          ? rawType
          : "featured";
      const rawStyle = String(row?.style || "carousel")
        .trim()
        .toLowerCase();
      const style = allowedStyles.has(rawStyle) ? rawStyle : "carousel";
      const businessSource = Array.isArray(row?.business_ids)
        ? row.business_ids
        : Array.isArray(row?.businessIds)
        ? row.businessIds
        : typeof row?.business_ids === "string"
        ? row.business_ids.split(",")
        : typeof row?.businessIds === "string"
        ? row.businessIds.split(",")
        : [];

      return {
        id: String(row?.id || `section-${index + 1}`).trim(),
        title: String(row?.title || "").trim(),
        subtitle: String(row?.subtitle || "").trim(),
        type,
        style,
        businessIds: businessSource
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id) && id > 0),
        active: row?.active !== false,
        order: Number.isFinite(Number(row?.order)) ? Number(row.order) : index + 1,
      };
    })
    .filter((row) => row.title && row.active)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function listingMatchesAdminCategory(restaurant, meta, categoryKey) {
  const key = String(categoryKey || "")
    .trim()
    .toLowerCase();

  if (!key) return true;

  if (key === "restaurants" || key === "restaurant") {
    return meta.type === "restaurant" || meta.type === "hybrid";
  }
  if (key === "grocery" || key === "groceries" || key === "markets") {
    return meta.type === "grocery" || meta.type === "hybrid";
  }
  if (key === "stores" || key === "store" || key === "shops" || key === "shop") {
    return meta.type === "store";
  }
  if (key === "featured") return meta.isFeatured;
  if (key === "sponsored") return meta.isSponsored;

  const haystack = [
    restaurant?.name,
    restaurant?.description,
    restaurant?.category_name,
    restaurant?.category,
    restaurant?.menu_category,
    ...(Array.isArray(restaurant?.tags) ? restaurant.tags : []),
    ...(Array.isArray(restaurant?.marketplace_tags)
      ? restaurant.marketplace_tags
      : []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(key);
}

function resolveSectionRowsForType(rows, type) {
  if (type === "restaurants") {
    return rows.filter(
      ({ meta }) => meta.type === "restaurant" || meta.type === "hybrid"
    );
  }
  if (type === "stores") {
    return rows.filter(({ meta }) => meta.type === "store");
  }
  if (type === "grocery") {
    return rows.filter(
      ({ meta }) => meta.type === "grocery" || meta.type === "hybrid"
    );
  }
  if (type === "hybrid") {
    return rows.filter(({ meta }) => meta.type === "hybrid");
  }
  if (type === "custom") {
    return [];
  }
  return rows.filter(({ meta }) => meta.isFeatured);
}

function resolveSectionTypeLabel(type) {
  if (type === "restaurants") return "Restaurants";
  if (type === "stores") return "Stores";
  if (type === "grocery") return "Grocery";
  if (type === "hybrid") return "Hybrid";
  if (type === "custom") return "Custom";
  return "Featured";
}

export default function RestaurantsPage() {
  const location = useLocation();
  const isRestaurantsOnlyPage = location.pathname === "/restaurants";
  const [searchParams] = useSearchParams();
  const { platformName } = usePlatformBranding();
  const [restaurants, setRestaurants] = useState([]);
  const [ratingByRestaurantId, setRatingByRestaurantId] = useState({});
  const [marketplaceSettings, setMarketplaceSettings] = useState(
    DEFAULT_MARKETPLACE_SETTINGS
  );
  const [platformSettingsRaw, setPlatformSettingsRaw] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [dataReady, setDataReady] = useState(false);
  const dataReadyRef = useRef(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState(
    isRestaurantsOnlyPage ? "restaurants" : "all"
  );
  const [activeCategory, setActiveCategory] = useState("all");
  const [scheduleNow, setScheduleNow] = useState(() => Date.now());
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const [accountAddresses, setAccountAddresses] = useState([]);
  const { isCustomer } = useCustomerCheckoutContext();
  const { deliveryLocation } = useDeliveryLocation();
  /**
   * Saved address + coords, or session-cached browser point from a prior flow
   * (see discoverLocation) — used for sort + honest location copy (no live GPS claim).
   */
  const [customerLocation, setCustomerLocation] = useState(null);
  const mapPickerPolicy = useMemo(
    () =>
      resolveMapPickerPolicy({
        platformSettings: platformSettingsRaw,
      }),
    [platformSettingsRaw]
  );
  const selectedDeliveryPoint =
    Number.isFinite(Number(deliveryLocation?.lat)) &&
    Number.isFinite(Number(deliveryLocation?.lng))
      ? {
          lat: Number(deliveryLocation.lat),
          lng: Number(deliveryLocation.lng),
          source:
            deliveryLocation?.source === "saved_address" ? "saved" : "browser",
        }
      : null;
  const customerPoint = selectedDeliveryPoint ?? customerLocation?.point ?? null;

  async function loadRestaurants() {
    try {
      setLoading(true);
      setError("");
      setRefreshError("");

      const [res, platformSettings] = await Promise.all([
        api.get("/public/restaurants"),
        getPublicPlatformSettings(),
      ]);
      setRestaurants(normalizeRestaurantsResponse(res?.data));
      setPlatformSettingsRaw(platformSettings || null);
      setMarketplaceSettings(resolveMarketplaceSettings(platformSettings));
      dataReadyRef.current = true;
      setDataReady(true);
      setError("");
      setRefreshError("");
    } catch (err) {
      console.error("Failed to load restaurants:", err);
      const msg = getLoadErrorMessage(err, "Failed to load restaurants.");
      if (dataReadyRef.current) {
        setRefreshError(msg);
      } else {
        setRestaurants([]);
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const q = searchParams.get("q");
    if (q != null) setSearchTerm(q);
  }, [searchParams]);

  useEffect(() => {
    if (location.pathname !== "/discover" && location.pathname !== "/restaurants") {
      return;
    }
    loadRestaurants();
  }, [location.key]);

  useEffect(() => {
    setTypeFilter(isRestaurantsOnlyPage ? "restaurants" : "all");
  }, [isRestaurantsOnlyPage]);

  useEffect(() => {
    let cancelled = false;
    async function loadRatings() {
      if (!Array.isArray(restaurants) || restaurants.length === 0) {
        setRatingByRestaurantId({});
        return;
      }
      const ids = [...new Set(restaurants.map((r) => r?.id).filter(Boolean))];
      const settled = await Promise.allSettled(
        ids.map((id) => api.get(`/restaurants/${id}/rating`))
      );
      if (cancelled) return;
      const next = {};
      settled.forEach((entry, idx) => {
        if (entry.status !== "fulfilled") return;
        const id = String(ids[idx]);
        const data = entry.value?.data || {};
        next[id] = {
          avg_rating: data?.avg_rating ?? null,
          reviews_count: data?.reviews_count ?? 0,
        };
      });
      setRatingByRestaurantId(next);
    }
    loadRatings();
    return () => {
      cancelled = true;
    };
  }, [restaurants]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setScheduleNow(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function resolveCustomerPoint() {
      if (isCustomer) {
        try {
          const data = await getAccountAddresses();
          if (cancelled) return;
          const list = data?.addresses;
          setAccountAddresses(Array.isArray(list) ? list : []);
          if (Array.isArray(list)) {
            for (const a of list) {
              const la = Number(a?.lat);
              const lo = Number(a?.lng);
              if (Number.isFinite(la) && Number.isFinite(lo)) {
                setCustomerLocation({
                  point: { lat: la, lng: lo, source: "saved" },
                  savedAddress: a,
                });
                return;
              }
            }
          }
        } catch (err) {
          const status = Number(err?.response?.status || 0);
          if (status !== 401 && status !== 403) {
            console.error("Failed to load account addresses:", err);
          }
          if (!cancelled) setAccountAddresses([]);
        }
      } else if (!cancelled) {
        setAccountAddresses([]);
      }
      if (cancelled) return;
      const cached = readCachedBrowserPointForDiscover();
      if (cached) {
        setCustomerLocation({
          point: { lat: cached.lat, lng: cached.lng, source: "browser" },
          savedAddress: null,
        });
      } else {
        setCustomerLocation(null);
      }
    }

    resolveCustomerPoint();
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  const decoratedRestaurants = useMemo(
    () =>
      restaurants.map((restaurant) => ({
        restaurant,
        meta: resolveListingMeta(restaurant),
        promotion: resolvePromotion(restaurant),
      })),
    [restaurants]
  );

  const customDiscoverCategories = useMemo(
    () => normalizeDiscoverCategories(marketplaceSettings.discoverCategories),
    [marketplaceSettings.discoverCategories]
  );

  const orderedCategories = useMemo(() => {
    if (customDiscoverCategories.length > 0) {
      return customDiscoverCategories;
    }
    const builtIn = MARKETPLACE_CATEGORIES.map((category, index) => ({
      id: String(category.id || `built-in-${index + 1}`),
      key: String(category.id),
      name: String(category.label),
      image: String(category.fallbackImage || ""),
      active: true,
      order: index + 1,
      isBuiltIn: true,
    }));
    return applyCategoryOrder(
      builtIn,
      Array.isArray(marketplaceSettings.categoryOrder)
        ? marketplaceSettings.categoryOrder
        : []
    );
  }, [customDiscoverCategories, marketplaceSettings.categoryOrder]);

  function handleCategorySelect(categoryId) {
    setActiveCategory(categoryId);
    if (categoryId !== "all" && typeof window !== "undefined") {
      const target = document.getElementById("restaurants-grid");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  function handleExplorePromos() {
    if (typeof window === "undefined") return;
    const target =
      document.getElementById("promo-carousel") ||
      document.getElementById("restaurants-grid");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const filteredRestaurants = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const usingCustomCategories = customDiscoverCategories.length > 0;

    return decoratedRestaurants.filter(({ restaurant, meta }) => {
      if (activeCategory !== "all") {
        const matchesCategory = usingCustomCategories
          ? listingMatchesAdminCategory(restaurant, meta, activeCategory)
          : matchesMarketplaceCategory(restaurant, meta, activeCategory);
        if (!matchesCategory) return false;
      }

      let matchesType = true;
      const effectiveTypeFilter = isRestaurantsOnlyPage ? "restaurants" : typeFilter;
      if (effectiveTypeFilter === "restaurants") {
        matchesType = meta.type === "restaurant" || meta.type === "hybrid";
      } else if (effectiveTypeFilter === "grocery") {
        matchesType = meta.type === "grocery" || meta.type === "hybrid";
      } else if (effectiveTypeFilter === "stores") {
        matchesType = meta.type === "store";
      } else if (effectiveTypeFilter === "featured") {
        matchesType = meta.isFeatured;
      }

      if (!matchesType) return false;
      if (!query) return true;

      const name = String(restaurant?.name || "").toLowerCase();
      const description = String(restaurant?.description || "").toLowerCase();
      const city = String(restaurant?.city || "").toLowerCase();

      return (
        name.includes(query) ||
        description.includes(query) ||
        city.includes(query)
      );
    });
  }, [
    decoratedRestaurants,
    searchTerm,
    typeFilter,
    isRestaurantsOnlyPage,
    activeCategory,
    customDiscoverCategories.length,
  ]);

  const discoveryDistanceById = useMemo(() => {
    const m = new Map();
    if (!customerPoint) return m;
    const from = { lat: customerPoint.lat, lng: customerPoint.lng };
    for (const r of restaurants) {
      if (!r) continue;
      const store = getRestaurantGeopoint(r);
      if (!store) continue;
      const km = haversineDistanceKm(from, store);
      if (km != null && Number.isFinite(km)) m.set(r.id, km);
    }
    return m;
  }, [restaurants, customerPoint]);

  const browseListRestaurants = useMemo(() => {
    if (!customerPoint) {
      return filteredRestaurants;
    }
    const from = { lat: customerPoint.lat, lng: customerPoint.lng };
    const withDist = filteredRestaurants.map((row) => {
      const store = getRestaurantGeopoint(row.restaurant);
      let distanceKm = null;
      if (store) {
        const km = haversineDistanceKm(from, store);
        if (km != null && Number.isFinite(km)) distanceKm = km;
      }
      return { ...row, distanceKm };
    });
    return [...withDist].sort(compareMarketplaceThenDistance);
  }, [filteredRestaurants, customerPoint]);

  const sponsoredRestaurants = useMemo(() => {
    const sponsored = decoratedRestaurants.filter(
      ({ meta }) => meta.isSponsored
    );
    return sponsored.slice(0, 8);
  }, [decoratedRestaurants]);

  const featuredRestaurants = useMemo(() => {
    const featured = decoratedRestaurants.filter(({ meta }) => meta.isFeatured);
    return featured.slice(0, 8);
  }, [decoratedRestaurants]);

  const promoRestaurants = useMemo(() => {
    const promos = decoratedRestaurants.filter(
      ({ promotion }) => promotion.hasPromo
    );
    return promos.slice(0, marketplaceSettings.dealsLimit || 6);
  }, [decoratedRestaurants, marketplaceSettings.dealsLimit]);
  const activePromoBanners = useMemo(
    () => normalizePromoBannersFromSettings(marketplaceSettings),
    [marketplaceSettings]
  );

  const configuredDiscoverSections = useMemo(
    () => normalizeDiscoverSections(marketplaceSettings.discoverSections),
    [marketplaceSettings.discoverSections]
  );

  const stats = useMemo(() => {
    const now = new Date(scheduleNow);
    const total = restaurants.length;
    const open = restaurants.filter((r) =>
      getEffectiveRestaurantOpenState(r, now)
    ).length;
    const closed = total - open;
    const verified = restaurants.filter((r) =>
      Boolean(r?.is_verified || r?.verified)
    ).length;

    return { total, open, closed, verified };
  }, [restaurants, scheduleNow]);
  const showStats = marketplaceSettings.showStats;

  const discoverSectionRows = useMemo(() => {
    if (!configuredDiscoverSections.length) return [];
    const byId = new Map(
      decoratedRestaurants.map((row) => [Number(row.restaurant?.id), row])
    );

    return configuredDiscoverSections
      .map((section) => {
        let rows = [];
        if (Array.isArray(section.businessIds) && section.businessIds.length > 0) {
          rows = section.businessIds
            .map((id) => byId.get(Number(id)))
            .filter(Boolean);
        } else if (section.type === "custom") {
          rows = [];
        } else {
          rows = resolveSectionRowsForType(decoratedRestaurants, section.type);
        }

        return {
          ...section,
          rows: rows.slice(0, 12),
        };
      })
      .filter((section) => section.rows.length > 0);
  }, [configuredDiscoverSections, decoratedRestaurants]);

  useEffect(() => {
    if (activeCategory === "all") return;
    const exists = orderedCategories.some((category) => category.key === activeCategory);
    if (!exists) setActiveCategory("all");
  }, [orderedCategories, activeCategory]);

  const discoverLocationLine = useMemo(
    () =>
      deliveryLocation
        ? getDeliveryLocationTopbarCopy(deliveryLocation)
        : getDiscoverLocationParts(customerLocation),
    [deliveryLocation, customerLocation]
  );
  const discoverLocationSortHint = useMemo(
    () =>
      selectedDeliveryPoint
        ? "Listings with a map pin are ordered by distance from your selected delivery location."
        : getDiscoverLocationSortHint(customerLocation),
    [selectedDeliveryPoint, customerLocation]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-[1440px] animate-pulse space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <div className="h-48 rounded-2xl bg-white" />
          <div className="h-24 rounded-2xl bg-white" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            <div className="h-80 rounded-2xl bg-white" />
            <div className="h-80 rounded-2xl bg-white" />
            <div className="h-80 rounded-2xl bg-white" />
            <div className="h-80 rounded-2xl bg-white" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !dataReady) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
          <PageErrorPanel
            title="Unable to load marketplace"
            message={error}
            onRetry={() => loadRestaurants()}
            retryLabel="Try again"
          />
        </div>
      </div>
    );
  }

  if (!marketplaceSettings.enabled) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm">
            <IconPin className="h-7 w-7 text-red-500" />
          </div>
          <h1 className="mt-6 text-3xl font-black tracking-tight">
            {platformName || "The marketplace"} is temporarily unavailable
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            Our discovery page is paused while we get things ready. Please check
            back soon, or continue directly to a menu link you already have.
          </p>
          <Link
            to="/"
            className="mt-8 inline-flex items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] hover:shadow-md"
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <CustomerMobileShell
      platformName={platformName}
      showLocationLabel={marketplaceSettings.showLocationLabel}
      truthfulLocationLabel
      discoverLocationPrefix={discoverLocationLine.prefix}
      discoverLocationEmphasis={discoverLocationLine.emphasis}
      onLocationPress={() => setLocationSheetOpen(true)}
      topBarProps={{ locationOnly: true }}
    >
      {/* ══════════════════════════════════════════════════════════════
           HERO — tightened rhythm, premium commercial feel
           ══════════════════════════════════════════════════════════════ */}
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 pb-7 pt-5 sm:px-6 sm:pb-9 sm:pt-7 lg:px-8 lg:pb-11 lg:pt-9">
          <div
            className={`hidden flex-wrap items-center gap-x-3 gap-y-2 md:flex ${
              marketplaceSettings.showLocationLabel
                ? "justify-between"
                : "justify-end"
            }`}
          >
            {marketplaceSettings.showLocationLabel ? (
              <div className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-500">
                <IconPin className="h-4 w-4 shrink-0 text-red-500" />
                <span className="min-w-0">
                  {discoverLocationLine.prefix ? (
                    <>
                      {discoverLocationLine.prefix}
                      <span className="font-bold text-slate-900">
                        {discoverLocationLine.emphasis}
                      </span>
                    </>
                  ) : (
                    <span className="font-bold text-slate-900">
                      {discoverLocationLine.emphasis}
                    </span>
                  )}
                </span>
              </div>
            ) : null}
            <DiscoverAccountMenu />
          </div>

          {marketplaceSettings.heading ? (
            <h1 className="mt-2 max-w-4xl text-[34px] font-black leading-[1.05] tracking-tight text-slate-900 sm:text-[44px] md:mt-3 lg:text-5xl xl:text-6xl">
              {marketplaceSettings.heading}
            </h1>
          ) : (
            <h1 className="mt-2 max-w-4xl text-[34px] font-black leading-[1.05] tracking-tight text-slate-900 sm:text-[44px] md:mt-3 lg:text-5xl xl:text-6xl">
              What are you{" "}
              <span className="text-[var(--color-primary)]">craving</span> today?
            </h1>
          )}

          <p className="mt-2 max-w-2xl text-sm text-slate-500 sm:text-base lg:text-lg">
            {marketplaceSettings.subheading ||
              "Discover restaurants, grocery shops, and local stores near you."}
          </p>
          {discoverLocationSortHint ? (
            <p className="mt-1.5 text-xs font-semibold text-emerald-800">
              {discoverLocationSortHint}
            </p>
          ) : null}

          {/* Primary search */}
          <div
            id="marketplace-search"
            className="relative mt-4 max-w-2xl md:mt-5"
          >
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <IconSearch />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                marketplaceSettings.searchPlaceholder ||
                "Search restaurants, grocery, shops\u2026"
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
            />
          </div>

          {activeCategory !== "all" ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setActiveCategory("all")}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
              >
                Filter active
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px]">
                  {activeCategory}
                </span>
                <span aria-hidden="true">×</span>
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
           MAIN
           ══════════════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-[1440px] px-3 pb-24 sm:px-6 lg:px-8">
        {/* Stats strip — neutral, compact */}
        {showStats ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3">
            {[
              { label: "Total", value: stats.total, tone: "text-slate-900" },
              { label: "Open", value: stats.open, tone: "text-emerald-600" },
              { label: "Closed", value: stats.closed, tone: "text-amber-600" },
              { label: "Verified", value: stats.verified, tone: "text-[var(--color-primary)]" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
                <p className={`mt-1 text-2xl font-black ${stat.tone}`}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {marketplaceSettings.showHeroPromo && activePromoBanners.length > 0 ? (
          <PromoBannerSlider
            banners={activePromoBanners}
            onExplore={handleExplorePromos}
          />
        ) : null}

        {marketplaceSettings.showDealsCarousel &&
        promoRestaurants.length > 0 ? (
          <div id="promo-carousel">
            <PromoCarousel
              items={promoRestaurants}
              scheduleNow={scheduleNow}
              title={marketplaceSettings.dealsTitle}
              subtitle={marketplaceSettings.dealsSubtitle}
              distanceById={discoveryDistanceById}
            />
          </div>
        ) : null}

        {/* CATEGORY STRIP — admin-managed categories */}
        {marketplaceSettings.showCategories && orderedCategories.length > 0 ? (
        <section
          aria-label="Marketplace categories"
          className="mt-6"
        >
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              Browse by category
            </h2>
            {activeCategory !== "all" ? (
              <button
                type="button"
                onClick={() => setActiveCategory("all")}
                className="text-xs font-extrabold text-[var(--color-primary)] transition hover:text-[var(--color-secondary)] active:scale-[0.97]"
              >
                Clear ×
              </button>
            ) : null}
          </div>

          <div
            role="tablist"
            aria-label="Marketplace categories"
            className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ scrollSnapType: "x mandatory" }}
          >
            {orderedCategories.map((category) => {
              const isActive = activeCategory === category.key;
              return (
                <button
                  key={category.id || category.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategorySelect(category.key)}
                  style={{ scrollSnapAlign: "start" }}
                  className={`group w-[140px] shrink-0 overflow-hidden rounded-xl border bg-white text-left shadow-sm outline-none transition-all focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 ${
                    isActive
                      ? "border-slate-900 ring-2 ring-slate-900"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="relative h-28 w-full overflow-hidden bg-gray-200">
                    <CategoryCardImage
                      image={category.image}
                      categoryKey={category.key}
                      categoryName={category.name}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <span className="line-clamp-2 text-xs font-extrabold leading-tight text-white drop-shadow-sm">
                        {category.name}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        ) : null}

        {discoverSectionRows.length > 0 ? (
          <section className="mt-8 space-y-8">
            {discoverSectionRows.map((section) => (
              <div key={section.id || `${section.type}-${section.order}-${section.title}`}>
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {resolveSectionTypeLabel(section.type)}
                    </span>
                    <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                      {section.title}
                    </h2>
                    {section.subtitle ? (
                      <p className="mt-1 text-sm text-slate-500">{section.subtitle}</p>
                    ) : null}
                  </div>
                </div>
                {section.style === "grid" ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-8">
                    {section.rows.map(({ restaurant, meta, promotion }, cardIndex) => {
                      const coverImage = getCoverImage(restaurant);
                      const isOpen = getEffectiveRestaurantOpenState(
                        restaurant,
                        new Date(scheduleNow)
                      );
                      const ctaLabel = resolveCtaLabel(
                        meta.type,
                        isOpen,
                        promotion.hasPromo
                      );
                      const distKm = discoveryDistanceById.get(restaurant.id);
                      const distLabel =
                        distKm != null && Number.isFinite(distKm)
                          ? formatDistanceAwayLabel(distKm)
                          : null;
                      const cardVariant = cardIndex === 0 ? "featured" : "default";
                      return (
                        <Link
                          key={`section-${section.id || section.order}-${restaurant.id}`}
                          to={meta.detailRoute}
                          className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition duration-200 hover:scale-[1.03] hover:border-slate-300 hover:shadow-xl ${
                            cardVariant === "featured"
                              ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                              : "border-slate-200/80 shadow-md"
                          }`}
                        >
                          <UnifiedMarketplaceCardBody
                            restaurant={restaurant}
                            meta={meta}
                            isOpen={isOpen}
                            coverImage={coverImage}
                            ctaLabel={ctaLabel}
                            distLabel={distLabel}
                            showVerifiedInOverlay={Boolean(meta.isVerified)}
                            variant={cardVariant}
                            showBadges={
                              meta.isFeatured || meta.isSponsored || promotion.hasPromo ? (
                                <>
                                  {meta.isFeatured ? <FeaturedBadge /> : null}
                                  {meta.isSponsored ? <SponsoredBadge /> : null}
                                  {promotion.hasPromo ? (
                                    <DealBadge label={promotion.label} />
                                  ) : null}
                                </>
                              ) : null
                            }
                          />
                        </Link>
                      );
                    })}
                  </div>
                ) : section.style === "compact" ? (
                  <div className="space-y-3.5">
                    {section.rows.map(({ restaurant, meta, promotion }, cardIndex) => {
                      const coverImage = getCoverImage(restaurant);
                      const isOpen = getEffectiveRestaurantOpenState(
                        restaurant,
                        new Date(scheduleNow)
                      );
                      const ctaLabel = resolveCtaLabel(
                        meta.type,
                        isOpen,
                        promotion.hasPromo
                      );
                      const distKm = discoveryDistanceById.get(restaurant.id);
                      const distLabel =
                        distKm != null && Number.isFinite(distKm)
                          ? formatDistanceAwayLabel(distKm)
                          : null;
                      const cardVariant = cardIndex === 0 ? "featured" : "default";
                      return (
                        <Link
                          key={`section-${section.id || section.order}-${restaurant.id}`}
                          to={meta.detailRoute}
                          className={`group flex w-full flex-col overflow-hidden rounded-2xl border bg-white transition hover:border-slate-300 hover:shadow-lg ${
                            cardVariant === "featured"
                              ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                              : "border-slate-200/80 shadow-md"
                          }`}
                        >
                          <UnifiedMarketplaceCardBody
                            restaurant={restaurant}
                            meta={meta}
                            isOpen={isOpen}
                            coverImage={coverImage}
                            ctaLabel={ctaLabel}
                            distLabel={distLabel}
                            showVerifiedInOverlay={Boolean(meta.isVerified)}
                            variant={cardVariant}
                            showBadges={
                              meta.isFeatured || meta.isSponsored || promotion.hasPromo ? (
                                <>
                                  {meta.isFeatured ? <FeaturedBadge /> : null}
                                  {meta.isSponsored ? <SponsoredBadge /> : null}
                                  {promotion.hasPromo ? (
                                    <DealBadge label={promotion.label} />
                                  ) : null}
                                </>
                              ) : null
                            }
                          />
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    style={{ scrollSnapType: "x mandatory" }}
                  >
                    {section.rows.map(({ restaurant, meta, promotion }, cardIndex) => {
                      const coverImage = getCoverImage(restaurant);
                      const isOpen = getEffectiveRestaurantOpenState(
                        restaurant,
                        new Date(scheduleNow)
                      );
                      const ctaLabel = resolveCtaLabel(
                        meta.type,
                        isOpen,
                        promotion.hasPromo
                      );
                      const distKm = discoveryDistanceById.get(restaurant.id);
                      const distLabel =
                        distKm != null && Number.isFinite(distKm)
                          ? formatDistanceAwayLabel(distKm)
                          : null;
                      const cardVariant = cardIndex === 0 ? "featured" : "default";

                      return (
                        <Link
                          key={`section-${section.id || section.order}-${restaurant.id}`}
                          to={meta.detailRoute}
                          className={`group flex w-[260px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-white transition hover:border-slate-300 hover:shadow-lg ${
                            cardVariant === "featured"
                              ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                              : "border-slate-200/80 shadow-md"
                          }`}
                          style={{ scrollSnapAlign: "start" }}
                        >
                          <UnifiedMarketplaceCardBody
                            restaurant={restaurant}
                            meta={meta}
                            isOpen={isOpen}
                            coverImage={coverImage}
                            ctaLabel={ctaLabel}
                            distLabel={distLabel}
                            showVerifiedInOverlay={Boolean(meta.isVerified)}
                            variant={cardVariant}
                            showBadges={
                              <>
                                {meta.isFeatured ? <FeaturedBadge /> : null}
                                {meta.isSponsored ? <SponsoredBadge /> : null}
                                {promotion.hasPromo ? (
                                  <DealBadge label={promotion.label} />
                                ) : null}
                              </>
                            }
                          />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </section>
        ) : null}

        {/* ═══════════════════════════════════════════════════════════
             SPONSORED — premium hero cards with commerce signals
             ═══════════════════════════════════════════════════════════ */}
        {!discoverSectionRows.length &&
        marketplaceSettings.showSponsoredSection &&
        sponsoredRestaurants.length > 0 ? (
          <section className="mt-6">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2">
                  <SponsoredBadge />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Promoted picks
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                  Featured &amp; Sponsored
                </h2>
              </div>
            </div>

            <div
              className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{ scrollSnapType: "x mandatory" }}
            >
              {sponsoredRestaurants.map(({ restaurant, meta, promotion }, sIdx) => {
                const distKm = discoveryDistanceById.get(restaurant.id);
                const distLabel =
                  distKm != null && Number.isFinite(distKm)
                    ? formatDistanceAwayLabel(distKm)
                    : null;
                const coverImage = getCoverImage(restaurant);
                const isOpen = getEffectiveRestaurantOpenState(
                  restaurant,
                  new Date(scheduleNow)
                );
                const ctaLabel = resolveCtaLabel(
                  meta.type,
                  isOpen,
                  promotion.hasPromo
                );
                const { rating, reviewCount } = resolveRatingFromApiMap(restaurant, ratingByRestaurantId);
                const delivery = resolveDeliveryWindow(restaurant);
                const cardVariant = sIdx === 0 ? "featured" : "default";
                return (
                  <Link
                    key={`sponsored-${restaurant.id}`}
                    to={meta.detailRoute}
                    className={`group flex w-[260px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-white transition hover:shadow-lg sm:w-72 ${
                      cardVariant === "featured"
                        ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                        : "border-slate-200/80 shadow-md"
                    }`}
                    style={{ scrollSnapAlign: "start" }}
                  >
                    <UnifiedMarketplaceCardBody
                      restaurant={restaurant}
                      meta={meta}
                      isOpen={isOpen}
                      coverImage={coverImage}
                      ctaLabel={ctaLabel}
                      distLabel={distLabel}
                      showVerifiedInOverlay={Boolean(meta.isVerified)}
                      variant={cardVariant}
                      showBadges={
                        <>
                          <SponsoredBadge />
                          {promotion.hasPromo ? (
                            <DealBadge label={promotion.label} />
                          ) : null}
                        </>
                      }
                      betweenMetaAndAction={
                        (marketplaceSettings.showRating && rating != null) ||
                        (marketplaceSettings.showDeliveryTime && delivery) ? (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600">
                            {marketplaceSettings.showRating && rating != null ? (
                              <RatingPill
                                rating={rating}
                                reviewCount={
                                  marketplaceSettings.showReviewCount
                                    ? reviewCount
                                    : null
                                }
                                variant="light"
                              />
                            ) : null}
                            {marketplaceSettings.showDeliveryTime && delivery ? (
                              <span className="inline-flex items-center gap-1 text-slate-600">
                                <IconClock className="h-3 w-3 text-slate-400" />
                                {delivery}
                              </span>
                            ) : null}
                          </div>
                        ) : null
                      }
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ═══════════════════════════════════════════════════════════
             FEATURED — curated tier, image-first cards
             ═══════════════════════════════════════════════════════════ */}
        {!discoverSectionRows.length &&
        marketplaceSettings.showFeaturedSection &&
        featuredRestaurants.length > 0 ? (
          <section className="mt-6">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2">
                  <FeaturedBadge />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Staff picks
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                  Featured places
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTypeFilter("featured");
                  setSearchTerm("");
                  const target = document.getElementById("restaurants-grid");
                  if (target) {
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className="group/viewall inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold text-[var(--color-primary)] transition hover:text-[var(--color-secondary)] active:scale-[0.97]"
              >
                View all
                <IconArrow className="h-3.5 w-3.5 transition-transform duration-200 group-hover/viewall:translate-x-0.5" />
              </button>
            </div>

            <div
              className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{ scrollSnapType: "x mandatory" }}
            >
              {featuredRestaurants.map(({ restaurant, meta, promotion }, fIdx) => {
                const distKm = discoveryDistanceById.get(restaurant.id);
                const distLabel =
                  distKm != null && Number.isFinite(distKm)
                    ? formatDistanceAwayLabel(distKm)
                    : null;
                const coverImage = getCoverImage(restaurant);
                const isOpen = getEffectiveRestaurantOpenState(
                  restaurant,
                  new Date(scheduleNow)
                );
                const ctaLabel = resolveCtaLabel(
                  meta.type,
                  isOpen,
                  promotion.hasPromo
                );
                const { rating } = resolveRatingFromApiMap(restaurant, ratingByRestaurantId);
                const delivery = resolveDeliveryWindow(restaurant);
                const cardVariant = fIdx === 0 ? "featured" : "default";
                return (
                  <Link
                    key={`featured-${restaurant.id}`}
                    to={meta.detailRoute}
                    className={`group flex w-[260px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-white transition duration-200 hover:scale-[1.03] hover:shadow-xl md:w-auto ${
                      cardVariant === "featured"
                        ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                        : "border-slate-200/80 shadow-md"
                    }`}
                    style={{ scrollSnapAlign: "start" }}
                  >
                    <UnifiedMarketplaceCardBody
                      restaurant={restaurant}
                      meta={meta}
                      isOpen={isOpen}
                      coverImage={coverImage}
                      ctaLabel={ctaLabel}
                      distLabel={distLabel}
                      showVerifiedInOverlay={Boolean(meta.isVerified)}
                      variant={cardVariant}
                      showBadges={
                        <>
                          <FeaturedBadge />
                          {promotion.hasPromo ? (
                            <DealBadge label={promotion.label} />
                          ) : null}
                        </>
                      }
                      betweenMetaAndAction={
                        (marketplaceSettings.showRating && rating != null) ||
                        (marketplaceSettings.showDeliveryTime && delivery) ? (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600">
                            {marketplaceSettings.showRating && rating != null ? (
                              <RatingPill rating={rating} variant="light" />
                            ) : null}
                            {marketplaceSettings.showDeliveryTime && delivery ? (
                              <span className="inline-flex items-center gap-1 text-slate-600">
                                <IconClock className="h-3 w-3 text-slate-400" />
                                {delivery}
                              </span>
                            ) : null}
                          </div>
                        ) : null
                      }
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* BROWSE ALL — header + filter pills */}
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Marketplace
            </span>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Browse all places
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {browseListRestaurants.length > 0
                ? `${browseListRestaurants.length} ${
                    browseListRestaurants.length === 1 ? "listing" : "listings"
                  } matching your filters`
                : "No listings match your current filters yet"}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Listing type"
            className="flex flex-wrap gap-2"
          >
            {(isRestaurantsOnlyPage
              ? [{ value: "restaurants", label: "Restaurants" }]
              : [
                  { value: "all", label: "All" },
                  { value: "restaurants", label: "Restaurants" },
                  { value: "grocery", label: "Grocery" },
                  { value: "stores", label: "Stores" },
                  { value: "featured", label: "Featured" },
                ]).map((option) => {
              const active = typeFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(option.value)}
                  className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-extrabold transition-all duration-200 ease-out active:scale-[0.97] ${
                    active
                      ? "bg-[var(--color-primary)] text-white shadow-sm hover:bg-[var(--color-secondary)]"
                      : "border border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-[color:var(--color-primary)]/40 hover:text-[var(--color-primary)]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <PageRefreshErrorBanner message={refreshError} />

        {/* ═══════════════════════════════════════════════════════════
             GRID — image-first premium cards with commerce signals
             ═══════════════════════════════════════════════════════════ */}
        {browseListRestaurants.length > 0 ? (
          <div
            id="restaurants-grid"
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-8"
          >
            {browseListRestaurants.map(
              (
                { restaurant, meta, promotion, distanceKm: rowDistanceKm },
                browseIdx
              ) => {
              const distLabel =
                rowDistanceKm != null && Number.isFinite(rowDistanceKm)
                  ? formatDistanceAwayLabel(rowDistanceKm)
                  : null;
              const coverImage = getCoverImage(restaurant);
              const isOpen = getEffectiveRestaurantOpenState(
                restaurant,
                new Date(scheduleNow)
              );
              const ctaLabel = resolveCtaLabel(
                meta.type,
                isOpen,
                promotion.hasPromo
              );
              const { rating, reviewCount } = resolveRatingFromApiMap(restaurant, ratingByRestaurantId);
              const delivery = resolveDeliveryWindow(restaurant);
              const priceLevel = resolvePriceLevel(restaurant);
              const tags = resolveTags(restaurant);
              const copy = resolveCardCopy(restaurant);
              const cardVariant = browseIdx === 0 ? "featured" : "default";

              return (
                <Link
                  key={restaurant.id}
                  to={meta.detailRoute}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition duration-200 hover:scale-[1.03] hover:border-slate-300 hover:shadow-xl ${
                    cardVariant === "featured"
                      ? "border-teal-200/50 shadow-lg ring-1 ring-teal-100/80"
                      : "border-slate-200/80 shadow-md"
                  }`}
                >
                  <UnifiedMarketplaceCardBody
                    restaurant={restaurant}
                    meta={meta}
                    isOpen={isOpen}
                    coverImage={coverImage}
                    ctaLabel={ctaLabel}
                    distLabel={distLabel}
                    showVerifiedInOverlay={Boolean(meta.isVerified)}
                    variant={cardVariant}
                    showBadges={
                      meta.isSponsored || meta.isFeatured || promotion.hasPromo ? (
                        <>
                          {meta.isSponsored ? <SponsoredBadge /> : null}
                          {!meta.isSponsored && meta.isFeatured ? (
                            <FeaturedBadge />
                          ) : null}
                          {promotion.hasPromo ? (
                            <DealBadge label={promotion.label} />
                          ) : null}
                        </>
                      ) : null
                    }
                    betweenMetaAndAction={(() => {
                      const hasCommerce =
                        (marketplaceSettings.showRating && rating != null) ||
                        (marketplaceSettings.showDeliveryTime && delivery) ||
                        (marketplaceSettings.showPriceLevel && priceLevel);
                      const hasTags =
                        marketplaceSettings.showTags && tags.length > 0;
                      if (!hasCommerce && !copy && !hasTags) return null;
                      return (
                        <>
                          {hasCommerce ? (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-slate-600">
                              {marketplaceSettings.showRating && rating != null ? (
                                <RatingPill
                                  rating={rating}
                                  reviewCount={
                                    marketplaceSettings.showReviewCount
                                      ? reviewCount
                                      : null
                                  }
                                  variant="light"
                                />
                              ) : null}
                              {marketplaceSettings.showDeliveryTime && delivery ? (
                                <span className="inline-flex items-center gap-1 text-slate-600">
                                  <IconClock className="h-3 w-3 text-slate-400" />
                                  {delivery}
                                </span>
                              ) : null}
                              {marketplaceSettings.showPriceLevel && priceLevel ? (
                                <span className="text-slate-600">{priceLevel}</span>
                              ) : null}
                            </div>
                          ) : null}
                          {copy ? (
                            <p className="line-clamp-2 text-xs leading-snug text-slate-500">
                              {copy}
                            </p>
                          ) : null}
                          {hasTags ? (
                            <div className="flex flex-wrap gap-1">
                              {tags.map((tag) => (
                                <TagChip key={tag} label={tag} />
                              ))}
                            </div>
                          ) : null}
                        </>
                      );
                    })()}
                  />
                </Link>
              );
            })}
          </div>
        ) : (
          <div
            id="restaurants-grid"
            className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center shadow-sm"
          >
            <h3 className="text-lg font-black text-slate-900">
              {activeCategory !== "all"
                ? "No listings in this category"
                : typeFilter === "grocery"
                ? "No grocery shops found"
                : typeFilter === "stores"
                ? "No stores found"
                : typeFilter === "featured"
                ? "No featured listings yet"
                : typeFilter === "restaurants"
                ? "No restaurants found"
                : "No listings found"}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              {activeCategory !== "all"
                ? "Try a different category, or clear it to see all listings."
                : "Try changing the search or filter, or come back later for more listings."}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {activeCategory !== "all" ? (
                <button
                  type="button"
                  onClick={() => setActiveCategory("all")}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-[color:var(--color-primary)]/40 hover:text-[var(--color-primary)] active:scale-[0.98]"
                >
                  Clear category
                </button>
              ) : null}

              <button
                type="button"
                onClick={loadRestaurants}
                className="inline-flex items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] hover:shadow-md active:scale-[0.98]"
              >
                Reload
              </button>
            </div>
          </div>
        )}
      </div>
      <DeliveryLocationSheet
        isOpen={locationSheetOpen}
        onClose={() => setLocationSheetOpen(false)}
        savedAddresses={isCustomer ? accountAddresses : []}
        requireReceiverPhone={!isCustomer}
        mapPickerEnabled={mapPickerPolicy.enabled}
        googleMapsApiKey={mapPickerPolicy.apiKey}
        mapConfigured={mapPickerPolicy.configured}
      />
    </CustomerMobileShell>
  );
}


