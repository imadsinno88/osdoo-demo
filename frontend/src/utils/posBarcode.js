/**
 * POS barcode lookup — USB/Bluetooth scanners typically type digits and send Enter.
 * Match is case-sensitive trim; first match wins if duplicates exist.
 */

export function normalizeBarcodeKey(value) {
  return String(value ?? "").trim();
}

/**
 * @param {object[]|undefined} catalogItems — current POS catalog (e.g. `catalogItems` after hybrid filter)
 * @param {string} scanned — raw input from scanner or manual entry
 * @returns {object|null} first item with matching `barcode`
 */
export function findItemByBarcode(catalogItems, scanned) {
  const key = normalizeBarcodeKey(scanned);
  if (!key) return null;
  const list = Array.isArray(catalogItems) ? catalogItems : [];
  return (
    list.find((item) => {
      const b = item?.barcode;
      if (b == null || String(b).trim() === "") return false;
      return normalizeBarcodeKey(b) === key;
    }) ?? null
  );
}
