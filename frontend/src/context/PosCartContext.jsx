import { createContext, useCallback, useContext, useMemo, useState } from "react";

/**
 * POS Phase 1 — local, page-scoped cart for the dashboard POS page.
 *
 * This context is intentionally separate from the public `CartContext`
 * (src/context/CartContext.jsx) so the owner's POS ticket can never
 * interfere with the customer-facing QR cart, even in the same browser.
 *
 * Each ticket line is identified by a stable `cartLineId` composed of the
 * base item id plus the hash of its selected option ids. In Phase 1 Step 2
 * modifiers are not wired yet, so `cartLineId` collapses to the item id,
 * but the shape already supports modifier lines safely for the next step.
 */

const PosCartContext = createContext(null);

function hashSelectedOptions(selectedOptions) {
  if (!Array.isArray(selectedOptions) || selectedOptions.length === 0) {
    return "";
  }

  const ids = selectedOptions
    .map((option) => Number(option?.id))
    .filter((id) => Number.isFinite(id) && id > 0);

  if (ids.length === 0) {
    return "";
  }

  return [...new Set(ids)].sort((a, b) => a - b).join("-");
}

function buildCartLineId(itemId, selectedOptions) {
  const optionsHash = hashSelectedOptions(selectedOptions);
  const base = String(itemId || "");

  return optionsHash ? `${base}::${optionsHash}` : base;
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function computeLineUnitPrice(item, selectedOptions) {
  const basePrice = toNumber(item?.price, 0);

  const optionsTotal = Array.isArray(selectedOptions)
    ? selectedOptions.reduce(
        (sum, option) => sum + toNumber(option?.price, 0),
        0
      )
    : 0;

  return Number((basePrice + optionsTotal).toFixed(2));
}

export function PosCartProvider({ children }) {
  const [lines, setLines] = useState([]);

  const addItem = useCallback((item, options = {}) => {
    if (!item || item.id === undefined || item.id === null) {
      return;
    }

    const selectedOptions = Array.isArray(options?.selected_options)
      ? options.selected_options
      : [];
    const quantityDelta = Math.max(1, Number(options?.quantity || 1));

    setLines((prev) => {
      const cartLineId = buildCartLineId(item.id, selectedOptions);
      const existingIndex = prev.findIndex(
        (line) => line.cartLineId === cartLineId
      );

      if (existingIndex >= 0) {
        return prev.map((line, index) =>
          index === existingIndex
            ? { ...line, quantity: line.quantity + quantityDelta }
            : line
        );
      }

      const unitPrice = computeLineUnitPrice(item, selectedOptions);

      return [
        ...prev,
        {
          cartLineId,
          itemId: Number(item.id),
          name: item.name || "Item",
          image: item.image || null,
          unit_price: unitPrice,
          base_price: toNumber(item.price, 0),
          quantity: quantityDelta,
          selected_options: selectedOptions,
        },
      ];
    });
  }, []);

  const increaseQuantity = useCallback((cartLineId) => {
    setLines((prev) =>
      prev.map((line) =>
        line.cartLineId === cartLineId
          ? { ...line, quantity: line.quantity + 1 }
          : line
      )
    );
  }, []);

  const decreaseQuantity = useCallback((cartLineId) => {
    setLines((prev) =>
      prev
        .map((line) =>
          line.cartLineId === cartLineId
            ? { ...line, quantity: line.quantity - 1 }
            : line
        )
        .filter((line) => line.quantity > 0)
    );
  }, []);

  const removeLine = useCallback((cartLineId) => {
    setLines((prev) => prev.filter((line) => line.cartLineId !== cartLineId));
  }, []);

  const clearAll = useCallback(() => {
    setLines([]);
  }, []);

  const itemCount = useMemo(
    () => lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0),
    [lines]
  );

  const subtotal = useMemo(
    () =>
      Number(
        lines
          .reduce(
            (sum, line) =>
              sum + Number(line.unit_price || 0) * Number(line.quantity || 0),
            0
          )
          .toFixed(2)
      ),
    [lines]
  );

  const total = subtotal;

  const value = useMemo(
    () => ({
      lines,
      itemCount,
      subtotal,
      total,
      addItem,
      increaseQuantity,
      decreaseQuantity,
      removeLine,
      clearAll,
    }),
    [
      lines,
      itemCount,
      subtotal,
      total,
      addItem,
      increaseQuantity,
      decreaseQuantity,
      removeLine,
      clearAll,
    ]
  );

  return (
    <PosCartContext.Provider value={value}>{children}</PosCartContext.Provider>
  );
}

export function usePosCart() {
  const context = useContext(PosCartContext);

  if (!context) {
    throw new Error("usePosCart must be used inside <PosCartProvider>.");
  }

  return context;
}

export default PosCartContext;
