import { createContext, useContext, useMemo, useState } from "react";

const CartContext = createContext(null);

function normalizeIncomingItem(item) {
  const safePrice =
    item?.price ?? item?.item_price ?? item?.unit_price ?? 0;
  const resolvedImage =
    item?.image ??
    item?.image_url ??
    item?.item_image ??
    item?.photo ??
    item?.thumbnail ??
    item?.category_image ??
    item?.category?.image ??
    item?.item?.image ??
    null;
  return {
    ...item,
    price: Number(safePrice),
    image: resolvedImage,
    image_url: item?.image_url ?? resolvedImage,
    item_image: item?.item_image ?? resolvedImage,
    photo: item?.photo ?? resolvedImage,
    thumbnail: item?.thumbnail ?? null,
    category_image: item?.category_image ?? item?.category?.image ?? null,
    restaurant_slug: item?.restaurant_slug ?? item?.store_slug ?? null,
  };
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [pendingStoreSwitch, setPendingStoreSwitch] = useState(null);

  function addToCart(item) {
    setCart((prev) => {
      const normalized = normalizeIncomingItem(item);
      const resolvedSlug =
        normalized.restaurant_slug ||
        normalized.store_slug ||
        prev[0]?.restaurant_slug ||
        prev[0]?.store_slug ||
        null;
      const line = { ...normalized, restaurant_slug: resolvedSlug };

      if (prev.length > 0 && resolvedSlug) {
        const curSlug = prev[0].restaurant_slug || prev[0].store_slug;
        if (curSlug && resolvedSlug !== curSlug) {
          queueMicrotask(() =>
            setPendingStoreSwitch({
              item: { ...item, restaurant_slug: resolvedSlug },
            })
          );
          return prev;
        }
      }

      const existing = prev.find((i) => i.id === line.id);
      if (existing) {
        return prev.map((i) =>
          i.id === line.id ? { ...i, quantity: (i.quantity || 1) + 1 } : i
        );
      }

      return [...prev, { ...line, quantity: 1 }];
    });
  }

  function confirmStoreSwitch() {
    if (!pendingStoreSwitch?.item) return;
    const raw = pendingStoreSwitch.item;
    setPendingStoreSwitch(null);
    const normalized = normalizeIncomingItem(raw);
    const slug = normalized.restaurant_slug || normalized.store_slug;
    setCart([
      {
        ...normalized,
        restaurant_slug: slug,
        quantity: 1,
      },
    ]);
  }

  function cancelStoreSwitch() {
    setPendingStoreSwitch(null);
  }

  function removeFromCart(itemId) {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  }

  function increaseQuantity(itemId) {
    setCart((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  }

  function decreaseQuantity(itemId) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === itemId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function clearCart() {
    setCart([]);
  }

  const itemCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  }, [cart]);

  const subtotal = useMemo(() => {
    return cart.reduce(
      (sum, item) =>
        sum + Number(item.price || 0) * Number(item.quantity || 0),
      0
    );
  }, [cart]);

  const value = {
    cart,
    setCart,
    addToCart,
    removeFromCart,
    increaseQuantity,
    decreaseQuantity,
    clearCart,
    itemCount,
    subtotal,
    pendingStoreSwitch,
    confirmStoreSwitch,
    cancelStoreSwitch,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
      {pendingStoreSwitch ? (
        <div
          className="fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-store-switch-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2
              id="cart-store-switch-title"
              className="text-lg font-black text-slate-900"
            >
              Start a new order?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your cart has items from another restaurant. To add this item,
              your current cart will be cleared.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cancelStoreSwitch}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmStoreSwitch}
                className="rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--color-secondary)]"
              >
                Clear cart &amp; add
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}

export default CartContext;

