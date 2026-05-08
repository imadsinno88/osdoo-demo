/**
 * Business Mode — single source of truth for the frontend.
 *
 * Canonical API / storage values: `restaurant`, `grocery`, `store`, `hybrid`.
 * Legacy `food` (and empty/unknown input) normalizes to `restaurant`.
 */

export const BUSINESS_MODES = Object.freeze({
  RESTAURANT: "restaurant",
  GROCERY: "grocery",
  STORE: "store",
  HYBRID: "hybrid",
  /**
   * @deprecated Legacy DB/API value; normalize to RESTAURANT. Do not use in new code.
   */
  FOOD: "food",
});

export const ALLOWED_BUSINESS_MODES = Object.freeze([
  BUSINESS_MODES.RESTAURANT,
  BUSINESS_MODES.GROCERY,
  BUSINESS_MODES.STORE,
  BUSINESS_MODES.HYBRID,
]);

/**
 * Owner / register pick list — 4 cards, values match persisted `business_mode`.
 */
/** Sub-type for `business_mode === "store"` (Settings + metadata). */
export const STORE_TYPE_OPTIONS = Object.freeze([
  { value: "electronics", label: "Electronics" },
  { value: "gifts", label: "Gifts" },
  { value: "flowers", label: "Flowers" },
  { value: "fashion", label: "Fashion" },
  { value: "beauty", label: "Beauty" },
  { value: "toys", label: "Toys" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "home", label: "Home" },
  { value: "other", label: "Other" },
]);

export const BUSINESS_MODE_OPTIONS = Object.freeze([
  {
    value: BUSINESS_MODES.RESTAURANT,
    label: "Restaurant",
    description: "Food & drinks — QR menu, dine-in, pickup, delivery.",
  },
  {
    value: BUSINESS_MODES.GROCERY,
    label: "Grocery",
    description: "Supermarket & daily essentials — category storefront, drawer cart.",
  },
  {
    value: BUSINESS_MODES.STORE,
    label: "Store",
    description: "Electronics, gifts, retail — product catalog and checkout.",
  },
  {
    value: BUSINESS_MODES.HYBRID,
    label: "Hybrid",
    description: "Restaurant and grocery/retail in one account.",
  },
]);

/** Coerce any input to a valid canonical mode. Unknown → restaurant. */
export function normalizeBusinessMode(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "food" || raw === "restaurant" || raw === "dining") {
    return BUSINESS_MODES.RESTAURANT;
  }
  if (
    raw === "grocery" ||
    raw === "market" ||
    raw === "supermarket" ||
    raw === "mini_market" ||
    raw === "minimarket"
  ) {
    return BUSINESS_MODES.GROCERY;
  }
  if (raw === "store" || raw === "shop" || raw === "retail") {
    return BUSINESS_MODES.STORE;
  }
  if (raw === "hybrid" || raw === "mixed") {
    return BUSINESS_MODES.HYBRID;
  }
  return BUSINESS_MODES.RESTAURANT;
}

/** Read a mode from any shape that might carry it, with safe default. */
export function resolveBusinessMode(source) {
  if (!source) return BUSINESS_MODES.RESTAURANT;
  if (typeof source === "string") return normalizeBusinessMode(source);

  if (source.business_mode !== undefined) {
    return normalizeBusinessMode(source.business_mode);
  }
  if (source.restaurant && source.restaurant.business_mode !== undefined) {
    return normalizeBusinessMode(source.restaurant.business_mode);
  }
  return BUSINESS_MODES.RESTAURANT;
}

/** True for food-service / QR-menu primary mode (legacy name kept for callers). */
export function isFoodMode(value) {
  return normalizeBusinessMode(value) === BUSINESS_MODES.RESTAURANT;
}

export function isGroceryMode(value) {
  return normalizeBusinessMode(value) === BUSINESS_MODES.GROCERY;
}

export function isStoreMode(value) {
  return normalizeBusinessMode(value) === BUSINESS_MODES.STORE;
}

export function isHybridMode(value) {
  return normalizeBusinessMode(value) === BUSINESS_MODES.HYBRID;
}

/**
 * Raw `business_mode` string (before normalization).
 */
export function getRawBusinessMode(source) {
  if (!source) return "";
  if (typeof source === "string") {
    return String(source).trim().toLowerCase();
  }
  const v =
    source.business_mode !== undefined
      ? source.business_mode
      : source.restaurant?.business_mode;
  return String(v ?? "").trim().toLowerCase();
}

/**
 * Grocery or dedicated retail store (excludes restaurant-only; hybrid
 * is checked separately in callers that need it).
 */
export function isRetailBusinessMode(source) {
  const m = resolveBusinessMode(source);
  return m === BUSINESS_MODES.GROCERY || m === BUSINESS_MODES.STORE;
}

/**
 * Pass the current mode and the set of modes for which a feature
 * should be visible.
 */
export function isModeAllowed(currentMode, allowedModes) {
  if (!allowedModes || allowedModes.length === 0) return true;
  const normalized = normalizeBusinessMode(currentMode);
  return allowedModes
    .map((m) => normalizeBusinessMode(m))
    .includes(normalized);
}

/** Human label for the current mode. */
export function getBusinessModeLabel(value) {
  const mode = normalizeBusinessMode(value);
  const match = BUSINESS_MODE_OPTIONS.find((opt) => opt.value === mode);
  return match ? match.label : "Restaurant";
}

/** Uppercase eyebrow for public storefront headers (RESTAURANT, GROCERY, …). */
export function getPublicStorefrontModeEyebrow(value) {
  return getBusinessModeLabel(value).toUpperCase();
}

/**
 * Search placeholder for public menu/shop, aligned to business mode.
 * See product copy: restaurant = menu, grocery = groceries, store = products, hybrid = neutral.
 */
export function getPublicStorefrontSearchPlaceholder(value) {
  const mode = normalizeBusinessMode(value);
  if (mode === BUSINESS_MODES.GROCERY) return "Search groceries";
  if (mode === BUSINESS_MODES.STORE) return "Search products";
  if (mode === BUSINESS_MODES.HYBRID) return "Search items";
  return "Search menu items";
}
