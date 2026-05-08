import { useCallback, useState } from "react";
import {
  getGeolocationErrorMessage,
  requestCurrentPosition,
} from "../utils/browserGeolocation";
import { writeCachedBrowserPointForDiscover } from "../utils/discoverLocation";

/**
 * Optional browser GPS for delivery checkout. Does not run automatically.
 */
export function useDeliveryGeolocation() {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  const clear = useCallback(() => {
    setCoords(null);
    setStatus("idle");
    setMessage("");
  }, []);

  const request = useCallback(async () => {
    setStatus("loading");
    setMessage("");

    try {
      const pos = await requestCurrentPosition();
      const lat = pos.coords?.latitude;
      const lng = pos.coords?.longitude;
      if (typeof lat !== "number" || typeof lng !== "number") {
        throw new Error("Invalid coordinates");
      }
      setCoords({ lat, lng });
      setStatus("success");
      setMessage("Location detected");
      writeCachedBrowserPointForDiscover(lat, lng);
      return { lat, lng };
    } catch (err) {
      setCoords(null);
      setStatus("error");
      setMessage(
        err?.message && !err.code
          ? err.message
          : getGeolocationErrorMessage(err)
      );
      return null;
    }
  }, []);

  return { coords, status, message, request, clear };
}
