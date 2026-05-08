import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import { getPublicMenu } from "../services/publicMenuService";
import { getMenuTheme } from "../utils/menuTheme";
import { normalizeMediaUrl } from "../utils/mediaUrl";
import {
  formatMoney,
  getPrimaryCurrencyCode,
  normalizeCurrencyCode,
} from "../utils/currency";

/**
 * Digits only — no currency symbol. Used when a code is not yet
 * available so we do not default to a misleading $ / USD.
 */
function formatAmountNeutral(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return "0.00";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function getCartLineBaseId(item) {
  const rawId = item?.item_id ?? item?.menu_item_id ?? item?.product_id ?? item?.id;
  if (rawId === null || rawId === undefined) return "";
  return String(rawId).split("-")[0];
}

function getCartItemImage(item, menuItemsById = null) {
  const menuItem =
    menuItemsById?.get?.(String(getCartLineBaseId(item))) ||
    menuItemsById?.get?.(String(item?.id)) ||
    null;
  return normalizeMediaUrl(
    item?.image_url ||
      item?.image ||
      item?.item_image ||
      item?.category_image ||
      item?.category?.image ||
      item?.item?.image ||
      menuItem?.image_url ||
      menuItem?.image ||
      menuItem?.item_image ||
      menuItem?.thumbnail ||
      menuItem?.photo ||
      item?.thumbnail ||
      item?.photo ||
      null
  );
}

/**
 * Food / restaurant cart (CartContext). Grocery uses a separate cart + routes.
 */
export default function MarketplaceCartPage() {
  const {
    cart,
    itemCount,
    subtotal,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const [menuRestaurant, setMenuRestaurant] = useState(null);
  const [menuFetchInFlight, setMenuFetchInFlight] = useState(false);
  const [menuItemsById, setMenuItemsById] = useState(() => new Map());

  const storeSlug = cart[0]?.restaurant_slug || cart[0]?.store_slug || null;

  const lineCurrencyCode = useMemo(() => {
    const raw = cart[0]?.base_currency;
    if (raw == null || String(raw).trim() === "") return null;
    return normalizeCurrencyCode(raw);
  }, [cart]);

  useEffect(() => {
    if (!storeSlug || cart.length === 0) {
      setMenuRestaurant(null);
      setMenuFetchInFlight(false);
      setMenuItemsById(new Map());
      return;
    }
    if (lineCurrencyCode) {
      setMenuRestaurant(null);
      setMenuFetchInFlight(false);
    }

    let cancelled = false;
    setMenuFetchInFlight(true);
    getPublicMenu(storeSlug)
      .then((data) => {
        if (cancelled) return;
        if (data && data.success !== false && data.restaurant) {
          setMenuRestaurant(data.restaurant);
          const nextMap = new Map();
          const categories = Array.isArray(data?.categories) ? data.categories : [];
          categories.forEach((category) => {
            (Array.isArray(category?.items) ? category.items : []).forEach((item) => {
              nextMap.set(String(item.id), item);
            });
          });
          (Array.isArray(data?.items) ? data.items : []).forEach((item) => {
            const existing = nextMap.get(String(item.id)) || {};
            nextMap.set(String(item.id), {
              ...existing,
              ...item,
            });
          });
          setMenuItemsById(nextMap);
        } else {
          setMenuRestaurant(null);
          setMenuItemsById(new Map());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMenuRestaurant(null);
          setMenuItemsById(new Map());
        }
      })
      .finally(() => {
        if (!cancelled) setMenuFetchInFlight(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeSlug, cart.length, lineCurrencyCode]);

  const displayCode = useMemo(() => {
    if (menuRestaurant) {
      return getPrimaryCurrencyCode(menuRestaurant);
    }
    if (lineCurrencyCode) {
      return lineCurrencyCode;
    }
    return null;
  }, [menuRestaurant, lineCurrencyCode]);

  const showNeutralMoney = !displayCode;
  const menuTheme = useMemo(() => getMenuTheme(menuRestaurant || {}), [menuRestaurant]);

  const displayMoney = (value) => {
    if (displayCode) {
      return formatMoney(Number(value || 0), displayCode);
    }
    return formatAmountNeutral(value);
  };

  const neutralTitle = menuFetchInFlight
    ? "Loading business currency"
    : "Amount without a currency code — your total is still correct for checkout";

  return (
    <CustomerMobileShell>
      <div
        className="min-h-screen px-4 py-5 sm:py-7"
        style={{
          background:
            menuTheme.dark
              ? `linear-gradient(180deg, ${menuTheme.palette.page}, ${menuTheme.palette.soft})`
              : `linear-gradient(180deg, ${menuTheme.palette.page}, ${menuTheme.primaryColor}10)`,
        }}
      >
        <div className="mx-auto max-w-5xl">
          <div
            className={`overflow-hidden border px-4 py-5 shadow-[0_20px_60px_rgba(15,23,42,0.10)] sm:px-6 ${menuTheme.card.className}`}
            style={menuTheme.card.style}
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: menuTheme.palette.muted }}>
              Checkout Ready
            </p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl" style={{ color: menuTheme.palette.text }}>
              Your cart
            </h1>
            <p className="mt-1 text-sm" style={{ color: menuTheme.palette.muted }}>
              One business per order. Edit quantities, then continue to checkout.
            </p>
          </div>

          {cart.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed px-6 py-14 text-center shadow-sm" style={menuTheme.surface}>
              <p className="font-semibold" style={{ color: menuTheme.palette.text }}>Your cart is empty</p>
              <p className="mt-2 text-sm" style={{ color: menuTheme.palette.muted }}>
                Add items from Discover to get started.
              </p>
              <Link
                to="/discover"
                className="mt-6 inline-flex rounded-xl px-5 py-3 text-sm font-extrabold shadow-sm transition hover:opacity-90"
                style={menuTheme.buttons.primary.style}
              >
                Browse Discover
              </Link>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
              <section className="space-y-3">
                {showNeutralMoney ? (
                  <p className="text-xs font-medium" style={{ color: menuTheme.palette.muted }}>
                    {menuFetchInFlight
                      ? "Loading currency for display…"
                      : "Amounts are shown in figures until your business currency is available."}
                  </p>
                ) : null}
                <ul className="space-y-3">
                  {cart.map((item) => {
                    const qty = Number(item.quantity || 1);
                    const line = Number(item.price || 0) * qty;
                    const options = Array.isArray(item.selected_options)
                      ? item.selected_options
                      : [];
                      const image = getCartItemImage(item, menuItemsById);
                    return (
                      <li
                        key={item.id}
                        className={`rounded-2xl border p-3 shadow-[0_12px_34px_rgba(15,23,42,0.08)] sm:p-4 ${menuTheme.card.className}`}
                        style={menuTheme.card.style}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border sm:h-[72px] sm:w-[72px]"
                            style={{ borderColor: menuTheme.palette.border, backgroundColor: menuTheme.palette.soft }}
                          >
                            {image ? (
                              <img src={image} alt={item.item_name || item.name || "Item"} className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-lg font-black" style={{ color: menuTheme.primaryColor }}>
                                {String(item.item_name || item.name || "I").charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate font-bold" style={{ color: menuTheme.palette.text }}>
                                  {item.item_name || item.name || "Item"}
                                </p>
                                {options.length > 0 ? (
                                  <p className="mt-1 line-clamp-1 text-xs" style={{ color: menuTheme.palette.muted }}>
                                    {options.map((o) => o.name).join(" · ")}
                                  </p>
                                ) : null}
                              </div>
                              <p
                                className="shrink-0 text-sm font-black tabular-nums sm:text-base"
                                style={{ color: menuTheme.primaryColor }}
                                title={showNeutralMoney ? neutralTitle : undefined}
                              >
                                {displayMoney(line)}
                              </p>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div
                                className="inline-flex items-center gap-1 rounded-xl border p-1"
                                style={{
                                  borderColor: `${menuTheme.primaryColor}42`,
                                  backgroundColor: `${menuTheme.primaryColor}14`,
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => decreaseQuantity(item.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-lg font-bold"
                                  aria-label="Decrease"
                                  style={{
                                    borderColor: `${menuTheme.primaryColor}44`,
                                    color: menuTheme.primaryColor,
                                    backgroundColor: menuTheme.palette.surface,
                                  }}
                                >
                                  −
                                </button>
                                <span className="min-w-[2rem] text-center text-sm font-black" style={{ color: menuTheme.palette.text }}>
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => increaseQuantity(item.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-lg font-black"
                                  aria-label="Increase"
                                  style={{
                                    backgroundColor: menuTheme.primaryColor,
                                    color: menuTheme.dark ? menuTheme.palette.page : menuTheme.palette.surface,
                                  }}
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.id)}
                                className="text-xs font-bold uppercase tracking-wide"
                                style={{ color: menuTheme.accentColor }}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <aside
                className={`h-fit rounded-2xl border p-4 shadow-[0_18px_48px_rgba(15,23,42,0.10)] sm:p-5 ${menuTheme.card.className}`}
                style={menuTheme.card.style}
              >
                <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: menuTheme.palette.muted }}>
                  Order Summary
                </p>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span style={{ color: menuTheme.palette.muted }}>Items</span>
                  <span className="font-bold" style={{ color: menuTheme.palette.text }}>
                    {itemCount}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: menuTheme.palette.border }}>
                  <span className="font-semibold" style={{ color: menuTheme.palette.text }}>
                    Subtotal
                  </span>
                  <span
                    className="text-xl font-black tabular-nums"
                    style={{ color: menuTheme.primaryColor }}
                    title={showNeutralMoney ? neutralTitle : undefined}
                  >
                    {displayMoney(subtotal)}
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  {storeSlug ? (
                    <Link
                      to={`/checkout/${storeSlug}`}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl text-center text-sm font-extrabold shadow-sm transition hover:opacity-95"
                      style={menuTheme.buttons.primary.style}
                    >
                      Continue to checkout
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-slate-200 px-4 py-3 text-sm font-bold text-slate-500">
                      Checkout unavailable
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => clearCart()}
                    className="min-h-[42px] rounded-xl border text-sm font-bold transition hover:opacity-90"
                    style={menuTheme.buttons.soft.style}
                  >
                    Clear cart
                  </button>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </CustomerMobileShell>
  );
}
