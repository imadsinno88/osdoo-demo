import { useCallback, useEffect, useMemo, useState } from "react";
import { getBrands } from "../services/brandService";
import { getItems } from "../services/itemService";
import { getCategories } from "../services/categoryService";
import { getStoredRestaurant } from "../utils/authStorage";
import { isRetailBusinessMode, resolveBusinessMode } from "../utils/businessMode";

/**
 * POS — catalog loading for the POS page (food, hybrid, or grocery).
 *
 * Reuses the existing dashboard services `getItems` and `getCategories`
 * (same `items` / `categories` tables the storefront uses). Grocery
 * mode does not use a different API; `PosPage` only changes labels and
 * skips modifiers.
 *
 * Filters items to `is_available = true` so the POS grid only shows
 * sellable items; admin/items management pages remain unchanged.
 */
export function usePosMenu() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [loadedItems, loadedCategories, loadedBrands] = await Promise.all([
        getItems(),
        getCategories(),
        getBrands(),
      ]);

      // Batch C: POS should only show items matching the restaurant's mode.
      //   grocery / store  → retail items only
      //   restaurant       → food items only
      //   hybrid           → food items by default (safe mode; no POS kind-switch needed)
      // Items that pre-date the item_kind column (null) pass through so
      // legacy shops don't suddenly become empty.
      const posMode = resolveBusinessMode(getStoredRestaurant());
      const targetKind = isRetailBusinessMode(posMode) ? "retail" : "food";

      const safeItems = Array.isArray(loadedItems)
        ? loadedItems.filter((item) => {
            if (item?.is_available === false) return false;
            if (item?.item_kind == null) return true; // backward compat
            return item.item_kind === targetKind;
          })
        : [];

      const safeCategories = Array.isArray(loadedCategories)
        ? loadedCategories
        : [];

      setItems(safeItems);
      setCategories(safeCategories);
      setBrands(Array.isArray(loadedBrands) ? loadedBrands : []);
    } catch (err) {
      console.error("Failed to load POS menu:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load POS menu."
      );
      setItems([]);
      setCategories([]);
      setBrands([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const itemsByCategory = useMemo(() => {
    const map = new Map();

    items.forEach((item) => {
      const key = item?.category_id ? Number(item.category_id) : 0;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key).push(item);
    });

    return map;
  }, [items]);

  const categoryCounts = useMemo(() => {
    const counts = {};

    categories.forEach((category) => {
      const id = Number(category?.id);
      counts[id] = itemsByCategory.get(id)?.length || 0;
    });

    counts.all = items.length;

    return counts;
  }, [categories, items, itemsByCategory]);

  return {
    items,
    categories,
    brands,
    itemsByCategory,
    categoryCounts,
    loading,
    error,
    reload: load,
  };
}

export default usePosMenu;
