import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * useGroceryCart — Grocery UI (Drawer Cart) cart state.
 *
 * Deliberately ISOLATED from the existing `CartContext` so the
 * restaurant menu + checkout flow keeps owning its own cart, and the
 * grocery page owns its own completely separate state container.
 *
 *   - No React Context. Just local `useState` held by the page that
 *     renders it. Pass the returned API down via props.
 *   - Optionally persisted to `localStorage` keyed by shop slug so the
 *     cart survives reloads per shop, with zero cross-shop bleed.
 *   - No network, no checkout, no order submission. This hook only
 *     manipulates an in-memory list of selected products.
 *
 * Shape returned:
 *   {
 *     items:       [{ id, name, price, image, quantity }],
 *     total:       number  (sum of price * quantity),
 *     itemCount:   number  (sum of quantities),
 *     getQuantity: (id) => number,
 *     addItem:     (product, qty = 1) => void,
 *     removeItem:  (id) => void,
 *     increaseQty: (id) => void,
 *     decreaseQty: (id) => void,
 *     clearCart:   () => void,
 *   }
 */

const STORAGE_PREFIX = "osdoo:grocery-cart";

function readFromStorage(key) {
  if (!key || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => sanitizeLine(entry))
      .filter((line) => line !== null);
  } catch {
    return [];
  }
}

function writeToStorage(key, value) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage quota / private mode — silently ignore */
  }
}

function sanitizeProduct(product) {
  if (!product || product.id === undefined || product.id === null) return null;
  const id = Number(product.id);
  if (!Number.isFinite(id)) return null;

  // Effective price: prefer `discount_price` when strictly less than
  // the list `price` (mirrors `resolveProductPricing` in the product
  // card so the cart total and the tile always agree). Any invalid
  // number falls back to 0 to keep the line safely renderable.
  const listPrice = Number(product.price);
  const discountPrice = Number(product.discount_price);
  const safeList = Number.isFinite(listPrice) && listPrice >= 0 ? listPrice : 0;
  const hasDiscount =
    Number.isFinite(discountPrice) && discountPrice > 0 && discountPrice < safeList;
  const effective = hasDiscount ? discountPrice : safeList;

  return {
    id,
    name: String(product.name ?? "Item"),
    price: effective,
    image: product.image ?? null,
  };
}

function sanitizeLine(entry) {
  const base = sanitizeProduct(entry);
  if (!base) return null;
  const quantity = Math.max(1, Math.floor(Number(entry?.quantity) || 1));
  return { ...base, quantity };
}

export default function useGroceryCart(slug) {
  const storageKey = slug ? `${STORAGE_PREFIX}:${slug}` : null;

  const [items, setItems] = useState(() => readFromStorage(storageKey));

  // Reset / rehydrate cart when the shop slug changes so each shop keeps
  // its own isolated bucket. Running on every slug change avoids mixing
  // items across shops in multi-tenant deployments.
  useEffect(() => {
    setItems(readFromStorage(storageKey));
  }, [storageKey]);

  useEffect(() => {
    writeToStorage(storageKey, items);
  }, [storageKey, items]);

  const addItem = useCallback((product, qty = 1) => {
    const clean = sanitizeProduct(product);
    if (!clean) return;
    const delta = Math.max(1, Math.floor(Number(qty) || 1));

    setItems((prev) => {
      const existing = prev.find((line) => line.id === clean.id);
      if (existing) {
        return prev.map((line) =>
          line.id === clean.id
            ? { ...line, quantity: line.quantity + delta }
            : line
        );
      }
      return [...prev, { ...clean, quantity: delta }];
    });
  }, []);

  const removeItem = useCallback((id) => {
    const target = Number(id);
    setItems((prev) => prev.filter((line) => line.id !== target));
  }, []);

  const increaseQty = useCallback((id) => {
    const target = Number(id);
    setItems((prev) =>
      prev.map((line) =>
        line.id === target ? { ...line, quantity: line.quantity + 1 } : line
      )
    );
  }, []);

  const decreaseQty = useCallback((id) => {
    const target = Number(id);
    setItems((prev) => {
      const next = [];
      for (const line of prev) {
        if (line.id !== target) {
          next.push(line);
          continue;
        }
        const q = line.quantity - 1;
        if (q > 0) next.push({ ...line, quantity: q });
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const total = useMemo(
    () => items.reduce((sum, line) => sum + line.price * line.quantity, 0),
    [items]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, line) => sum + line.quantity, 0),
    [items]
  );

  const getQuantity = useCallback(
    (id) => {
      const target = Number(id);
      const found = items.find((line) => line.id === target);
      return found ? found.quantity : 0;
    },
    [items]
  );

  return {
    items,
    total,
    itemCount,
    getQuantity,
    addItem,
    removeItem,
    increaseQty,
    decreaseQty,
    clearCart,
  };
}
