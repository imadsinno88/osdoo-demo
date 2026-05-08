function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj || {}, key);
}

function toBoolean(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

function toTrimmedString(value) {
  return String(value ?? "").trim();
}

export function resolveMapPickerPolicy({
  restaurant = null,
  platformSettings = null,
  accountMode = false,
} = {}) {
  const restaurantCandidate = restaurant && typeof restaurant === "object" ? restaurant : null;
  const platformCandidate =
    platformSettings && typeof platformSettings === "object" ? platformSettings : null;

  const restaurantHasToggle = restaurantCandidate
    ? hasOwn(restaurantCandidate, "enable_map_picker")
    : false;
  const restaurantHasKey = restaurantCandidate
    ? hasOwn(restaurantCandidate, "google_maps_api_key")
    : false;
  const restaurantHasAnyMapConfig = restaurantHasToggle || restaurantHasKey;

  const platformHasToggle = platformCandidate
    ? hasOwn(platformCandidate, "enable_map_picker")
    : false;
  const platformHasKey = platformCandidate
    ? hasOwn(platformCandidate, "google_maps_api_key")
    : false;
  const platformHasAnyMapConfig = platformHasToggle || platformHasKey;

  const useRestaurantSource = !accountMode && restaurantHasAnyMapConfig;
  const chosen = useRestaurantSource
    ? { source: "restaurant", values: restaurantCandidate }
    : platformHasAnyMapConfig
      ? { source: "platform", values: platformCandidate }
      : null;

  if (!chosen) {
    return {
      enabled: false,
      apiKey: "",
      source: "disabled",
      configured: false,
    };
  }

  const enabledFlag = toBoolean(chosen.values?.enable_map_picker);
  const apiKey = toTrimmedString(chosen.values?.google_maps_api_key);
  const configured = Boolean(apiKey);
  const enabled = enabledFlag && configured;

  return {
    enabled,
    apiKey,
    source: chosen.source,
    configured,
  };
}

export default resolveMapPickerPolicy;
