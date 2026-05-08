/**
 * Browser location cache for /discover proximity (no page-load prompt).
 * Written when the user uses "Use current location" in checkout/address flows.
 */
export const DISCOVER_BROWSER_POINT_KEY = "osdoo_discover_browser_point";

export function readCachedBrowserPointForDiscover() {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(DISCOVER_BROWSER_POINT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    const lat = Number(p?.lat);
    const lng = Number(p?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng, source: "browser" };
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * @param {number} lat
 * @param {number} lng
 */
export function writeCachedBrowserPointForDiscover(lat, lng) {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    window.sessionStorage.setItem(
      DISCOVER_BROWSER_POINT_KEY,
      JSON.stringify({ lat, lng, ts: Date.now() })
    );
  } catch {
    // ignore
  }
}

/**
 * Short line for a saved account address (label, city, or trimmed line).
 * @param {Record<string, unknown> | null | undefined} address
 * @returns {string}
 */
export function formatSavedAddressHeadline(address) {
  if (!address || typeof address !== "object") return "";
  const label = String(address.label || "").trim();
  const city = String(address.city || "").trim();
  const line = String(address.address_line || "").trim();
  if (label && city) return `${label} · ${city}`;
  if (label) return label;
  if (city) return city;
  if (line) return line.length > 45 ? `${line.slice(0, 43).trim()}…` : line;
  return "";
}

/**
 * Text for the Discover header / mobile “Delivering to” row. Never uses
 * platform name or “your city” as a location — only real address copy or
 * an honest “browser map point” / neutral prompt.
 * @param {{ point: { lat: number, lng: number, source: 'saved' | 'browser' }, savedAddress?: object | null } | null} customerLocation
 * @returns {{ prefix: string | null, emphasis: string }}
 */
export function getDiscoverLocationParts(customerLocation) {
  const point = customerLocation?.point;
  if (!point) {
    return { prefix: null, emphasis: "Set your delivery location" };
  }
  if (point.source === "saved") {
    const saved = customerLocation?.savedAddress;
    const place = formatSavedAddressHeadline(saved);
    return {
      prefix: "Delivering to ",
      emphasis: place || "saved address",
    };
  }
  if (point.source === "browser") {
    return {
      prefix: null,
      emphasis: "Recent map point (this device)",
    };
  }
  return { prefix: null, emphasis: "Set your delivery location" };
}

/**
 * Short explainer for distance sort — accurate about saved address vs
 * session-cached coordinates (not a live GPS fix).
 * @param {{ point: { lat: number, lng: number, source: 'saved' | 'browser' }, savedAddress?: object | null } | null} customerLocation
 * @returns {string | null}
 */
export function getDiscoverLocationSortHint(customerLocation) {
  const point = customerLocation?.point;
  if (!point) return null;
  if (point.source === "saved") {
    return "Listings with a map pin are ordered by distance from this saved address.";
  }
  if (point.source === "browser") {
    return "Listings with a map pin use coordinates saved in this browser from an earlier visit — not a live GPS position.";
  }
  return null;
}
