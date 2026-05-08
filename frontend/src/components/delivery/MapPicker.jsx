import { useEffect, useMemo, useRef, useState } from "react";
import { requestCurrentPosition, getGeolocationErrorMessage } from "../../utils/browserGeolocation";
import { loadGoogleMapsApi } from "../../utils/googleMapsLoader";

const BEIRUT_FALLBACK = { lat: 33.8938, lng: 35.5018 };

function toFinite(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizePoint(value, fallback = BEIRUT_FALLBACK) {
  const lat = toFinite(value?.lat);
  const lng = toFinite(value?.lng);
  if (lat == null || lng == null) return fallback;
  return { lat, lng };
}

export default function MapPicker({
  enabled = false,
  apiKey = "",
  value = null,
  fallbackCenter = null,
  onChange,
  showCurrentLocationButton = true,
}) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const geocoderRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  onChangeRef.current = onChange;

  const center = useMemo(() => {
    const fromValue = normalizePoint(value, null);
    if (fromValue) return fromValue;
    return normalizePoint(fallbackCenter, BEIRUT_FALLBACK);
  }, [value, fallbackCenter]);

  const hasMap = enabled && String(apiKey || "").trim();

  useEffect(() => {
    if (!hasMap) {
      setStatus("idle");
      setError("");
      return;
    }

    let cancelled = false;
    setStatus("loading");
    setError("");

    loadGoogleMapsApi(apiKey)
      .then(() => {
        if (cancelled || !mapRef.current || !window.google?.maps) return;
        const maps = window.google.maps;
        const map = new maps.Map(mapRef.current, {
          center,
          zoom: 15,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        });
        const marker = new maps.Marker({
          map,
          position: center,
          draggable: true,
        });
        const geocoder = new maps.Geocoder();

        mapInstanceRef.current = map;
        markerRef.current = marker;
        geocoderRef.current = geocoder;

        const emitPoint = (lat, lng, address = "") => {
          const next = {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            address: String(address || "").trim(),
          };
          onChangeRef.current?.(next);
        };

        const reverseGeocode = (lat, lng) => {
          geocoder.geocode({ location: { lat, lng } }, (results, geocodeStatus) => {
            const line =
              geocodeStatus === "OK" && Array.isArray(results) && results[0]
                ? results[0].formatted_address || ""
                : "";
            emitPoint(lat, lng, line);
          });
        };

        map.addListener("click", (event) => {
          const lat = event?.latLng?.lat?.();
          const lng = event?.latLng?.lng?.();
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          marker.setPosition({ lat, lng });
          reverseGeocode(lat, lng);
        });

        marker.addListener("dragend", (event) => {
          const lat = event?.latLng?.lat?.();
          const lng = event?.latLng?.lng?.();
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          reverseGeocode(lat, lng);
        });

        setStatus("ready");
      })
      .catch((loadError) => {
        if (cancelled) return;
        setStatus("error");
        setError(loadError?.message || "Unable to load Google Maps.");
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey, center, hasMap]);

  useEffect(() => {
    if (!mapInstanceRef.current || !markerRef.current) return;
    const point = normalizePoint(value, null);
    if (!point) return;
    markerRef.current.setPosition(point);
    mapInstanceRef.current.panTo(point);
  }, [value?.lat, value?.lng]);

  async function handleUseCurrentLocation() {
    try {
      setError("");
      const pos = await requestCurrentPosition();
      const lat = Number(pos?.coords?.latitude);
      const lng = Number(pos?.coords?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error("Unable to detect current location.");
      }
      if (markerRef.current) {
        markerRef.current.setPosition({ lat, lng });
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.panTo({ lat, lng });
      }
      if (geocoderRef.current) {
        geocoderRef.current.geocode(
          { location: { lat, lng } },
          (results, geocodeStatus) => {
            const line =
              geocodeStatus === "OK" && Array.isArray(results) && results[0]
                ? results[0].formatted_address || ""
                : "";
            onChangeRef.current?.({
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              address: String(line || "").trim(),
            });
          }
        );
      } else {
        onChangeRef.current?.({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          address: "",
        });
      }
    } catch (geoError) {
      setError(getGeolocationErrorMessage(geoError));
    }
  }

  if (!hasMap) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <div ref={mapRef} className="h-56 w-full md:h-64" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showCurrentLocationButton ? (
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Use current location
          </button>
        ) : (
          <span />
        )}
        <span className="text-xs font-semibold text-slate-500">
          {status === "loading"
            ? "Loading map..."
            : "Tap map or drag pin to adjust location"}
        </span>
      </div>
      {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
    </div>
  );
}
