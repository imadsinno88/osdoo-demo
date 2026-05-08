/**
 * Wraps `navigator.geolocation.getCurrentPosition` in a Promise for checkout flows.
 * Safe when `geolocation` is missing (e.g. some privacy browsers, HTTP in legacy cases).
 */
export function requestCurrentPosition(
  options = { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
) {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.reject(
      new Error("Location is not available in this browser.")
    );
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function getGeolocationErrorMessage(err) {
  if (!err) return "Could not get your location.";
  const code = err.code;
  if (code === 1) return "Location permission denied.";
  if (code === 2) return "Position unavailable.";
  if (code === 3) return "Location request timed out.";
  return "Could not get your location.";
}
