import { createContext, useContext, useMemo } from "react";

/**
 * Currency System — Phase C2 (Display Layer) + optional POS settings merge
 * (when `onSettingsUpdate` is provided from /pos only).
 */

const PosSettingsContext = createContext(null);

export function PosSettingsProvider({ settings, onSettingsUpdate, children }) {
  const value = useMemo(
    () => ({
      settings: settings ?? null,
      onSettingsUpdate: onSettingsUpdate ?? null,
    }),
    [settings, onSettingsUpdate]
  );

  return (
    <PosSettingsContext.Provider value={value}>
      {children}
    </PosSettingsContext.Provider>
  );
}

export function usePosSettings() {
  const context = useContext(PosSettingsContext);
  return context?.settings ?? null;
}

/** Returns merge callback from `/pos` provider, or null on dashboard PosPage. */
export function usePosSettingsUpdate() {
  const context = useContext(PosSettingsContext);
  return context?.onSettingsUpdate ?? null;
}

export default PosSettingsContext;
