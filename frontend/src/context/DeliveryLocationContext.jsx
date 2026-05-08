import { createContext, useContext, useMemo, useState } from "react";
import {
  clearDeliveryLocationStorage,
  normalizeDeliveryLocation,
  readDeliveryLocationStorage,
  writeDeliveryLocationStorage,
} from "../utils/deliveryLocationStorage";

const DeliveryLocationContext = createContext(null);

export function DeliveryLocationProvider({ children }) {
  // Contract reference: docs/ADDRESS-DATA-CONTRACT.md (section 2).
  // Guest/public flows rely on this context + localStorage as shared address truth.
  const [deliveryLocation, setDeliveryLocationState] = useState(() =>
    readDeliveryLocationStorage()
  );

  function setDeliveryLocation(nextLocation) {
    const normalized = normalizeDeliveryLocation(nextLocation);
    setDeliveryLocationState(normalized);
    writeDeliveryLocationStorage(normalized);
  }

  function clearDeliveryLocation() {
    setDeliveryLocationState(null);
    clearDeliveryLocationStorage();
  }

  const value = useMemo(
    () => ({
      deliveryLocation,
      setDeliveryLocation,
      clearDeliveryLocation,
    }),
    [deliveryLocation]
  );

  return (
    <DeliveryLocationContext.Provider value={value}>
      {children}
    </DeliveryLocationContext.Provider>
  );
}

export function useDeliveryLocation() {
  const context = useContext(DeliveryLocationContext);
  if (!context) {
    throw new Error("useDeliveryLocation must be used within DeliveryLocationProvider");
  }
  return context;
}
