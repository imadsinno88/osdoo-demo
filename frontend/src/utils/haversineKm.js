/**
 * Great-circle distance on the WGS84 sphere (sufficient for short delivery
 * ranges). No external services — pure math.
 */

const EARTH_RADIUS_KM = 6371;

function toNumber(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function isValidLatLng(lat, lng) {
  return (
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * @param {{ lat: number, lng: number }} a
 * @param {{ lat: number, lng: number }} b
 * @returns {number | null} distance in km, or null if inputs invalid
 */
export function haversineDistanceKm(a, b) {
  if (!a || !b) return null;
  const lat1 = toNumber(a.lat);
  const lng1 = toNumber(a.lng);
  const lat2 = toNumber(b.lat);
  const lng2 = toNumber(b.lng);
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    !isValidLatLng(lat1, lng1) ||
    !isValidLatLng(lat2, lng2)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sdlat = Math.sin(dLat / 2);
  const sdlng = Math.sin(dLng / 2);
  const c =
    2 *
    Math.asin(
      Math.sqrt(
        sdlat * sdlat +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sdlng * sdlng
      )
    );
  return EARTH_RADIUS_KM * c;
}

/**
 * Heuristic extraction of lat/lng from common Google Maps URL shapes.
 * No network — string parsing only. Returns null when no coordinates found.
 * @param {string} url
 * @returns {{ lat: number, lng: number } | null}
 */
export function parseGoogleMapsUrlLatLng(url) {
  if (!url || typeof url !== "string") return null;
  const s = url.trim();
  if (!s) return null;

  const tryPair = (lat, lng) => {
    const la = toNumber(lat);
    const lo = toNumber(lng);
    if (la == null || lo == null) return null;
    if (!isValidLatLng(la, lo)) return null;
    return { lat: la, lng: lo };
  };

  // .../@lat,lng,z or .../@lat,lng
  const at = s.match(/@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,|$|\/)/);
  if (at) {
    const p = tryPair(at[1], at[2]);
    if (p) return p;
  }

  // ?q=lat,lng or &q=lat%2Clng
  const qm = s.match(
    /[?&]q=(-?\d{1,3}(?:\.\d+)?)(?:%2C|,)(-?\d{1,3}(?:\.\d+)?)/i
  );
  if (qm) {
    const p = tryPair(qm[1], qm[2]);
    if (p) return p;
  }

  // &ll=lat,lng
  const ll = s.match(
    /[?&]ll=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/i
  );
  if (ll) {
    const p = tryPair(ll[1], ll[2]);
    if (p) return p;
  }

  return null;
}

/**
 * Restaurant anchor for distance. Priority:
 * 1) explicit `store_lat` / `store_lng` (owner settings)
 * 2) `lat` / `lng` on the payload
 * 3) `latitude` / `longitude`
 * 4) coordinates parsed from `google_maps_link` when the URL encodes a point
 * @param {object | null | undefined} restaurant
 * @returns {{ lat: number, lng: number } | null}
 */
export function getRestaurantGeopoint(restaurant) {
  if (!restaurant || typeof restaurant !== "object") return null;

  const storeLat = toNumber(restaurant.store_lat);
  const storeLng = toNumber(restaurant.store_lng);
  if (storeLat != null && storeLng != null && isValidLatLng(storeLat, storeLng)) {
    return { lat: storeLat, lng: storeLng };
  }

  const pairs = [
    ["lat", "lng"],
    ["latitude", "longitude"],
  ];
  for (const [a, b] of pairs) {
    const lat = toNumber(restaurant[a]);
    const lng = toNumber(restaurant[b]);
    if (lat != null && lng != null && isValidLatLng(lat, lng)) {
      return { lat, lng };
    }
  }

  const fromLink = parseGoogleMapsUrlLatLng(
    String(restaurant.google_maps_link || "")
  );
  return fromLink;
}

/**
 * Customer side for delivery checkout: browser GPS, or pin on a saved address.
 * @param {object} params
 * @returns {{ lat: number, lng: number } | null}
 */
export function getCustomerDeliveryGeopoint({
  deliveryAddressMode,
  selectedSavedAddressId,
  savedAddresses,
  deliveryCoords,
}) {
  if (deliveryAddressMode === "saved" && selectedSavedAddressId != null) {
    const list = Array.isArray(savedAddresses) ? savedAddresses : [];
    const addr = list.find(
      (x) => x && Number(x.id) === Number(selectedSavedAddressId)
    );
    if (addr) {
      const lat = toNumber(addr.lat);
      const lng = toNumber(addr.lng);
      if (lat != null && lng != null && isValidLatLng(lat, lng)) {
        return { lat, lng };
      }
    }
    return null;
  }

  if (
    deliveryCoords &&
    typeof deliveryCoords.lat === "number" &&
    typeof deliveryCoords.lng === "number" &&
    isValidLatLng(deliveryCoords.lat, deliveryCoords.lng)
  ) {
    return { lat: deliveryCoords.lat, lng: deliveryCoords.lng };
  }

  return null;
}

/**
 * @param {number | null} km
 * @returns {string | null} e.g. "About 4.2 km away" or null
 */
export function formatDeliveryDistanceLabel(km) {
  if (km == null || !Number.isFinite(km) || km < 0) return null;
  return `About ${km.toFixed(1)} km away`;
}

/** Client fallback when owner has not set `delivery_price_per_km` on settings. */
export const DELIVERY_PRICE_PER_KM = 1.0;

/**
 * @param {object | null | undefined} platformSettings
 * @returns {"owner_only"|"platform_only"|"both"}
 */
export function getPlatformDeliveryPricingMode(platformSettings) {
  const m = String(platformSettings?.platform_delivery_pricing_mode || "both")
    .toLowerCase()
    .trim();
  if (m === "owner_only" || m === "platform_only" || m === "both") {
    return m;
  }
  return "both";
}

/**
 * @param {object | null} restaurant
 * @param {object | null} platformSettings — public `getPublicPlatformSettings()` payload
 * @returns {object} shape compatible with `resolveDeliveryPricePerKm` / max-distance helpers
 */
export function getEffectiveDeliveryPricingSource(restaurant, platformSettings) {
  if (getPlatformDeliveryPricingMode(platformSettings) === "platform_only") {
    return {
      delivery_price_per_km: platformSettings?.platform_delivery_price_per_km,
      minimum_delivery_fee: platformSettings?.platform_minimum_delivery_fee,
      max_delivery_distance_km: platformSettings?.platform_max_delivery_distance_km,
      delivery_fee: platformSettings?.platform_flat_delivery_fee,
    };
  }
  return {
    delivery_price_per_km: restaurant?.delivery_price_per_km,
    minimum_delivery_fee: restaurant?.minimum_delivery_fee,
    max_delivery_distance_km: restaurant?.max_delivery_distance_km,
    delivery_fee: restaurant?.delivery_fee,
  };
}

/**
 * Flat delivery when no distance; respects platform vs owner source.
 * @param {object | null} restaurant
 * @param {object | null} platformSettings
 * @returns {number}
 */
export function resolveFlatDeliveryFeeForCheckout(restaurant, platformSettings) {
  const n = Number(
    getEffectiveDeliveryPricingSource(restaurant, platformSettings).delivery_fee
  );
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/**
 * @param {object | null | undefined} restaurant — or merged pricing from `getEffectiveDeliveryPricingSource`
 * @returns {number} price per km (>= 0)
 */
export function resolveDeliveryPricePerKm(restaurant) {
  const raw = restaurant?.delivery_price_per_km;
  if (raw === null || raw === undefined || raw === "") {
    return DELIVERY_PRICE_PER_KM;
  }
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 0) {
    return n;
  }
  return DELIVERY_PRICE_PER_KM;
}

/**
 * @param {object | null | undefined} restaurant
 * @returns {number} minimum charge (>= 0) when using distance-based fee
 */
export function resolveMinimumDeliveryFee(restaurant) {
  const raw = restaurant?.minimum_delivery_fee;
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 0) {
    return n;
  }
  return 0;
}

/**
 * @param {number | null} km
 * @param {number} [pricePerKm] — from `resolveDeliveryPricePerKm(restaurant)` or constant
 * @returns {number | null} fee in currency units, 2 decimals, or null if no distance
 */
export function deliveryFeeFromDistanceKm(km, pricePerKm = DELIVERY_PRICE_PER_KM) {
  if (km == null || !Number.isFinite(km) || km < 0) return null;
  const rate = Number(pricePerKm);
  const r = Number.isFinite(rate) && rate >= 0 ? rate : DELIVERY_PRICE_PER_KM;
  const raw = km * r;
  return Math.round(raw * 100) / 100;
}

/**
 * Apply owner minimum after per-km calculation: max(raw, minimum).
 * @param {number | null} distanceFee
 * @param {number} minimumFee
 * @returns {number | null}
 */
export function applyMinimumDeliveryFee(distanceFee, minimumFee) {
  if (distanceFee == null || !Number.isFinite(distanceFee)) return null;
  const min = Number(minimumFee);
  if (!Number.isFinite(min) || min <= 0) {
    return Math.round(distanceFee * 100) / 100;
  }
  return Math.round(Math.max(distanceFee, min) * 100) / 100;
}

/** Shown when distance is known and over the effective max; blocks checkout. */
export const DELIVERY_OUT_OF_RANGE_MESSAGE =
  "This location is outside our maximum delivery range.";

/**
 * When distance is known and strictly exceeds the effective max (and max &gt; 0), delivery must not be allowed.
 * @param {number | null} km from {@link getCheckoutDeliveryKilometers}
 * @param {object | null} pricingSource from {@link getEffectiveDeliveryPricingSource}
 * @returns {boolean}
 */
export function isDeliveryDistanceOverMax(km, pricingSource) {
  if (km == null || !Number.isFinite(km) || km < 0) return false;
  const max = Number(pricingSource?.max_delivery_distance_km);
  if (!Number.isFinite(max) || max <= 0) return false;
  return km > max;
}

/**
 * Soft copy when a max distance is configured but we could not compute distance (no hard block).
 * @param {object} params
 * @param {number | null} params.km
 * @param {object | null} params.pricingSource
 * @returns {string | null}
 */
export function getDeliveryRangeVerificationNote({ km, pricingSource }) {
  const max = Number(pricingSource?.max_delivery_distance_km);
  if (!Number.isFinite(max) || max <= 0) return null;
  if (km != null && Number.isFinite(km) && km >= 0) return null;
  return "We couldn’t confirm distance yet. Use your current location or a saved address to see if we can deliver here.";
}

/**
 * @param {object} params
 * @param {object | null} params.restaurant
 * @param {string} params.deliveryAddressMode
 * @param {number | string | null} params.selectedSavedAddressId
 * @param {object[]} params.savedAddresses
 * @param {{ lat: number, lng: number } | null} params.deliveryCoords
 * @returns {number | null} km
 */
export function getCheckoutDeliveryKilometers({
  restaurant,
  deliveryAddressMode,
  selectedSavedAddressId,
  savedAddresses,
  deliveryCoords,
}) {
  if (!restaurant) return null;
  const from = getRestaurantGeopoint(restaurant);
  const to = getCustomerDeliveryGeopoint({
    deliveryAddressMode,
    selectedSavedAddressId,
    savedAddresses,
    deliveryCoords,
  });
  if (!from || !to) return null;
  return haversineDistanceKm(from, to);
}
