import { formatSavedAddressSummary } from "../components/checkout/SavedDeliveryAddressPicker";
import {
  DELIVERY_OUT_OF_RANGE_MESSAGE,
  getDeliveryRangeVerificationNote,
} from "./haversineKm";
import {
  DELIVERY_NOT_AVAILABLE_AT_LOCATION,
  hasActiveDeliveryZones,
} from "./deliveryZones";

/**
 * Display-only context for checkout “where we’re measuring from” (no pricing impact).
 */
export function getDeliveryLocationContext({
  deliveryAddressMode,
  selectedSavedAddressId,
  savedAddresses,
  deliveryCoords,
  customerAddressText,
}) {
  const typed = (customerAddressText || "").trim();
  if (
    deliveryAddressMode === "saved" &&
    selectedSavedAddressId != null &&
    Array.isArray(savedAddresses)
  ) {
    const addr = savedAddresses.find(
      (x) => x && Number(x.id) === Number(selectedSavedAddressId)
    );
    if (addr) {
      return {
        sourceLabel: "Your saved address",
        sourceDetail: formatSavedAddressSummary(addr),
        kind: "saved",
      };
    }
  }
  if (
    deliveryCoords &&
    typeof deliveryCoords.lat === "number" &&
    typeof deliveryCoords.lng === "number"
  ) {
    return {
      sourceLabel: "Current location",
      sourceDetail: "We use this to estimate distance and delivery options.",
      kind: "browser",
    };
  }
  if (typed) {
    return {
      sourceLabel: "Address you entered",
      sourceDetail:
        "We can’t measure distance from text alone. Use your current location to check if we deliver here.",
      kind: "manual",
    };
  }
  return {
    sourceLabel: "No location yet",
    sourceDetail: "Add an address or use your current location.",
    kind: "none",
  };
}

/**
 * One-line eligibility for the order summary (display only; rules unchanged).
 */
export function getDeliveryEligibilitySummaryLine({
  deliveryZoneBlocked,
  deliveryDistanceBlocked,
  km,
  pricingSource,
  restaurant,
}) {
  if (deliveryZoneBlocked) {
    return { tone: "error", text: DELIVERY_NOT_AVAILABLE_AT_LOCATION };
  }
  if (deliveryDistanceBlocked) {
    return { tone: "error", text: DELIVERY_OUT_OF_RANGE_MESSAGE };
  }
  const soft = getDeliveryRangeVerificationNote({ km, pricingSource });
  if (soft) {
    return { tone: "warn", text: soft };
  }
  if (km != null && Number.isFinite(km)) {
    if (hasActiveDeliveryZones(restaurant?.delivery_zones)) {
      return {
        tone: "ok",
        text: "You’re in the delivery area.",
      };
    }
    return {
      tone: "ok",
      text: "Delivery is available for this location.",
    };
  }
  if (hasActiveDeliveryZones(restaurant?.delivery_zones)) {
    return {
      tone: "info",
      text: "Share your location so we can confirm you’re in the delivery area.",
    };
  }
  return {
    tone: "info",
    text: "Add your location to confirm distance and delivery fee.",
  };
}
