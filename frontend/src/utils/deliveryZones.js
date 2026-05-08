import { getCustomerDeliveryGeopoint, haversineDistanceKm } from "./haversineKm";

/**
 * @typedef {{ label: string, center_lat: number, center_lng: number, radius_km: number }} CircleDeliveryZone
 */

export const DELIVERY_ZONES_VERSION = 1;

export const DELIVERY_NOT_AVAILABLE_AT_LOCATION =
  "We don’t deliver to this area.";

/**
 * @param {unknown} raw
 * @returns {CircleDeliveryZone[]}
 */
export function normalizeDeliveryZonesList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const z of raw) {
    if (!z || typeof z !== "object") continue;
    const la = Number(z.center_lat);
    const lo = Number(z.center_lng);
    const r = Number(z.radius_km);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || !Number.isFinite(r) || r <= 0) {
      continue;
    }
    if (la < -90 || la > 90 || lo < -180 || lo > 180) continue;
    out.push({
      label: String(z.label != null && String(z.label).trim() ? z.label : "Zone").slice(
        0,
        120
      ),
      center_lat: la,
      center_lng: lo,
      radius_km: r,
    });
  }
  return out;
}

/**
 * @param {unknown} zones
 * @returns {boolean}
 */
export function hasActiveDeliveryZones(zones) {
  return normalizeDeliveryZonesList(zones).length > 0;
}

/**
 * @param {CircleDeliveryZone[]} zones
 * @param {{ lat: number, lng: number }} customerPoint
 * @returns {boolean} true if inside at least one zone
 */
export function isPointInsideAnyDeliveryZone(zones, customerPoint) {
  const list = normalizeDeliveryZonesList(zones);
  if (list.length === 0) return false;
  if (!customerPoint || !Number.isFinite(customerPoint.lat) || !Number.isFinite(customerPoint.lng)) {
    return false;
  }
  const from = { lat: customerPoint.lat, lng: customerPoint.lng };
  for (const z of list) {
    const to = { lat: z.center_lat, lng: z.center_lng };
    const km = haversineDistanceKm(from, to);
    if (km != null && Number.isFinite(km) && km <= z.radius_km) {
      return true;
    }
  }
  return false;
}

/**
 * When result is `true`, block delivery. When `false`, do not use zones to block
 * (no zones, or no customer point — fall back to max-distance rules only).
 * @param {string} deliveryType
 * @param {object | null} restaurant
 * @param {object} geoParams
 * @returns {boolean}
 */
export function isDeliveryZoneHardBlocked(deliveryType, restaurant, geoParams) {
  if (deliveryType !== "delivery" || !restaurant) return false;
  if (!hasActiveDeliveryZones(restaurant.delivery_zones)) return false;
  const pt = getCustomerDeliveryGeopoint(geoParams);
  if (!pt) return false;
  return !isPointInsideAnyDeliveryZone(restaurant.delivery_zones, pt);
}

/** @deprecated use hasActiveDeliveryZones / isPointInsideAnyDeliveryZone */
export function pointInDeliveryZonesPlaceholder() {
  return null;
}
