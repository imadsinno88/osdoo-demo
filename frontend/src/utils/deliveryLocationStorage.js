const DELIVERY_LOCATION_KEY = "osdoo_delivery_location";

function normalizeString(value) {
  const text = String(value ?? "").trim();
  return text || "";
}

function normalizeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizeDeliveryLocation(raw) {
  // Contract reference: docs/ADDRESS-DATA-CONTRACT.md (sections 1 & 2).
  // Keep aliases/backward-compatible keys normalized into one canonical shape.
  if (!raw || typeof raw !== "object") return null;

  const addressLine =
    normalizeString(raw.address_line) || normalizeString(raw.street);
  const floorValue =
    normalizeString(raw.floor) || normalizeString(raw.apartment);
  const noteValue =
    normalizeString(raw.delivery_note) || normalizeString(raw.instructions);
  const addressSummary = normalizeString(raw.address);

  const location = {
    id: normalizeString(raw.id),
    address_id: Number.isFinite(Number(raw.address_id))
      ? Number(raw.address_id)
      : null,
    label: normalizeString(raw.label),
    address: addressSummary,
    address_line: addressLine,
    city: normalizeString(raw.city),
    street: addressLine,
    building: normalizeString(raw.building),
    floor: floorValue,
    apartment: floorValue,
    delivery_note: noteValue,
    instructions: noteValue,
    receiver_name: normalizeString(raw.receiver_name),
    receiver_phone: normalizeString(raw.receiver_phone),
    lat: normalizeNumber(raw.lat),
    lng: normalizeNumber(raw.lng),
    source: normalizeString(raw.source) || "manual_address",
  };

  const hasAddress =
    Boolean(location.address) ||
    Boolean(location.address_line) ||
    Boolean(location.city) ||
    Boolean(location.building) ||
    Boolean(location.floor);
  const hasCoords =
    Number.isFinite(location.lat) && Number.isFinite(location.lng);

  if (!hasAddress && !hasCoords) return null;

  if (!location.label) {
    if (location.source === "current_location") location.label = "Current location";
    else if (location.source === "saved_address") location.label = "Saved address";
    else location.label = "Delivery address";
  }

  return location;
}

export function buildDeliveryAddressLine(location) {
  const normalized = normalizeDeliveryLocation(location);
  if (!normalized) return "";
  const parts = [
    normalized.address_line,
    normalized.city,
    normalized.building,
    normalized.floor,
  ].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(", ");
  }
  return normalized.address || "";
}

export function getDeliveryAddressDisplay(location) {
  return buildDeliveryAddressLine(location) || "Delivery address selected";
}

export function mapSavedAddressToDeliveryLocation(address, fallback = null) {
  if (!address || typeof address !== "object") {
    return normalizeDeliveryLocation(fallback);
  }

  return normalizeDeliveryLocation({
    ...fallback,
    id: String(address.id ?? ""),
    address_id:
      Number.isFinite(Number(address.id)) && Number(address.id) > 0
        ? Number(address.id)
        : null,
    label: String(address.label || "Saved address").trim() || "Saved address",
    address_line: String(address.address_line || "").trim(),
    city: String(address.city || "").trim(),
    building: String(address.building || "").trim(),
    floor: String(address.floor || "").trim(),
    delivery_note: String(address.note || "").trim(),
    receiver_phone:
      String(address.phone_number || "").trim() ||
      String(fallback?.receiver_phone || "").trim(),
    receiver_name: String(fallback?.receiver_name || "").trim(),
    lat: address.lat,
    lng: address.lng,
    source: "saved_address",
  });
}

export function readDeliveryLocationStorage() {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(DELIVERY_LOCATION_KEY);
    if (!raw) return null;
    return normalizeDeliveryLocation(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeDeliveryLocationStorage(location) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const normalized = normalizeDeliveryLocation(location);
    if (!normalized) {
      window.localStorage.removeItem(DELIVERY_LOCATION_KEY);
      return;
    }
    window.localStorage.setItem(DELIVERY_LOCATION_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage failures
  }
}

export function clearDeliveryLocationStorage() {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(DELIVERY_LOCATION_KEY);
  } catch {
    // ignore storage failures
  }
}

export function getDeliveryLocationTopbarCopy(location) {
  const normalized = normalizeDeliveryLocation(location);
  if (!normalized) {
    return {
      prefix: null,
      emphasis: "Set delivery location",
    };
  }

  const emphasis =
    normalized.label ||
    normalized.address ||
    normalized.street ||
    "Selected address";

  return {
    prefix: "Delivering to ",
    emphasis,
  };
}
