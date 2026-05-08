const GOOGLE_MAPS_SCRIPT_ID = "osdoo-google-maps-script";
let loadPromise = null;

function hasGoogleMapsLoaded() {
  return Boolean(window?.google?.maps);
}

export function loadGoogleMapsApi(apiKey) {
  const key = String(apiKey || "").trim();
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser."));
  }
  if (!key) {
    return Promise.reject(new Error("Google Maps API key is missing."));
  }
  if (hasGoogleMapsLoaded()) {
    return Promise.resolve(window.google.maps);
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(GOOGLE_MAPS_SCRIPT_ID);
    if (existing) {
      existing.addEventListener("load", () => {
        if (hasGoogleMapsLoaded()) {
          resolve(window.google.maps);
        } else {
          reject(new Error("Google Maps script loaded without maps object."));
        }
      });
      existing.addEventListener("error", () => {
        reject(new Error("Failed to load Google Maps script."));
      });
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      key
    )}&libraries=places`;
    script.onload = () => {
      if (hasGoogleMapsLoaded()) {
        resolve(window.google.maps);
        return;
      }
      reject(new Error("Google Maps script loaded without maps object."));
    };
    script.onerror = () => reject(new Error("Failed to load Google Maps script."));
    document.head.appendChild(script);
  }).catch((error) => {
    loadPromise = null;
    throw error;
  });

  return loadPromise;
}
