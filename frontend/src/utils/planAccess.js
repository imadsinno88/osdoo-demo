const PRODUCT_PLAN_FLAG_KEYS = new Set([
  "analytics",
  "pdf_export",
  "campaigns",
  "pos",
  "stories",
  "customers_export",
  "smart_ranking",
]);

/**
 * Resolves a single plan object for feature checks and preserves `feature_overrides`.
 * Handles legacy `restaurant.plan` as a string by clearing `plan` (no object) so
 * callers can safely read `restaurant.plan.features` only on a real plan object.
 *
 * @param {Record<string, unknown> | null | undefined} rawRestaurant
 * @returns {Record<string, unknown> | null}
 */
export function normalizeRestaurantPlanAccess(rawRestaurant) {
  if (rawRestaurant == null || typeof rawRestaurant !== "object" || Array.isArray(rawRestaurant)) {
    return null;
  }

  let planObject = null;
  if (
    rawRestaurant.plan != null &&
    typeof rawRestaurant.plan === "object" &&
    !Array.isArray(rawRestaurant.plan)
  ) {
    planObject = rawRestaurant.plan;
  } else if (
    rawRestaurant.current_plan != null &&
    typeof rawRestaurant.current_plan === "object" &&
    !Array.isArray(rawRestaurant.current_plan)
  ) {
    planObject = rawRestaurant.current_plan;
  } else if (
    rawRestaurant.subscription != null &&
    typeof rawRestaurant.subscription === "object" &&
    !Array.isArray(rawRestaurant.subscription) &&
    rawRestaurant.subscription.plan != null &&
    typeof rawRestaurant.subscription.plan === "object" &&
    !Array.isArray(rawRestaurant.subscription.plan)
  ) {
    planObject = rawRestaurant.subscription.plan;
  }

  return { ...rawRestaurant, plan: planObject };
}

/**
 * @param {Record<string, unknown> | null | undefined} normalized
 * @returns {Record<string, unknown> | undefined}
 */
function getPlanFeaturesRecordFromNormalized(normalized) {
  const plan = normalized?.plan;
  if (plan == null || typeof plan !== "object" || Array.isArray(plan)) {
    return undefined;
  }
  if (!Object.prototype.hasOwnProperty.call(plan, "features")) {
    return undefined;
  }
  const f = plan.features;
  if (f == null) {
    return {};
  }
  if (typeof f === "object" && !Array.isArray(f)) {
    return f;
  }
  if (Array.isArray(f) && f.length === 0) {
    return {};
  }
  return undefined;
}

function hasFeatureProductFlag(normalized, featureName) {
  const o = normalized.feature_overrides;
  if (o && typeof o === "object" && !Array.isArray(o)) {
    if (Object.prototype.hasOwnProperty.call(o, featureName)) {
      return !!o[featureName];
    }
  }

  const f = getPlanFeaturesRecordFromNormalized(normalized);
  if (f == null) {
    return false;
  }
  if (Object.prototype.hasOwnProperty.call(f, featureName)) {
    return !!f[featureName];
  }
  if (Object.keys(f).length === 0) {
    return true;
  }
  return true;
}

function hasFeatureNonProductKey(normalized, featureName) {
  const f = getPlanFeaturesRecordFromNormalized(normalized);
  if (f == null) {
    return true;
  }
  if (Object.prototype.hasOwnProperty.call(f, featureName)) {
    return !!f[featureName];
  }
  if (Object.keys(f).length === 0) {
    return true;
  }
  return true;
}

/**
 * Resolves a single boolean product flag. Normalizes the restaurant first.
 * For premium product flags: override → `plan.features` (explicit) → default when
 * `plan.features` is an empty object (treated as all enabled) or a key is omitted
 * in a non-empty map (omitted = on). If the plan object is missing or has no
 * `features` field, access is denied unless an override explicitly allows it.
 *
 * @param {Record<string, unknown> | null | undefined} restaurant
 * @param {string} featureName
 * @returns {boolean}
 */
export function hasFeature(restaurant, featureName) {
  if (typeof featureName !== "string" || !featureName) {
    return false;
  }

  const normalized = normalizeRestaurantPlanAccess(
    restaurant != null && typeof restaurant === "object" && !Array.isArray(restaurant)
      ? restaurant
      : null
  );

  if (normalized == null) {
    if (PRODUCT_PLAN_FLAG_KEYS.has(featureName)) {
      return false;
    }
    return true;
  }

  if (PRODUCT_PLAN_FLAG_KEYS.has(featureName)) {
    return hasFeatureProductFlag(normalized, featureName);
  }
  return hasFeatureNonProductKey(normalized, featureName);
}

export function featureLimit(restaurant, featureName) {
  if (typeof featureName !== "string" || !featureName) {
    return null;
  }

  const normalized = normalizeRestaurantPlanAccess(
    restaurant != null && typeof restaurant === "object" && !Array.isArray(restaurant)
      ? restaurant
      : null
  );

  if (normalized == null) {
    return null;
  }

  const features = getPlanFeaturesRecordFromNormalized(normalized);
  if (features == null || !Object.prototype.hasOwnProperty.call(features, featureName)) {
    return null;
  }

  const raw = features[featureName];
  if (typeof raw === "string" && raw.trim().toLowerCase() === "unlimited") {
    return null;
  }

  const numeric = Number(raw);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  if (numeric < 0) {
    return null;
  }

  if (numeric === 0) {
    return null;
  }

  return Math.trunc(numeric);
}

/**
 * Identifies 403 responses from `PlanEnforcement` / plan-gated owner APIs.
 * Returns false for other 403s (e.g. missing restaurant context, wrong role) so
 * those keep normal error handling.
 */
export function isPlanFeatureDeniedError(err) {
  const status = err?.response?.status;
  if (status !== 403) {
    return false;
  }

  const message = String(err?.response?.data?.message ?? "").trim();
  if (!message) {
    return false;
  }

  const m = message.toLowerCase();
  if (m.includes("restaurant context")) {
    return false;
  }
  if (m.includes("unauthorized")) {
    return false;
  }
  if (m === "forbidden" || m === "access denied" || m === "forbidden.") {
    return false;
  }

  if (m === "upgrade required" || m.includes("upgrade your plan") || m.includes("upgrade to")) {
    return true;
  }
  if (m.includes("upgrade") && m.includes("plan")) {
    return true;
  }

  return false;
}
