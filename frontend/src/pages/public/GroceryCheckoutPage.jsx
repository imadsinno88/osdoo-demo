import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  getPublicMenu,
  submitPublicOrder,
} from "../../services/publicMenuService";
import { applyPromoCode } from "../../services/promoService";
import useGroceryCart from "../../hooks/useGroceryCart";
import { useCustomerCheckoutContext } from "../../hooks/useCustomerCheckoutContext";
import CheckoutGuestOrSignInBanner from "../../components/checkout/CheckoutGuestOrSignInBanner";
import CustomerMobileShell from "../../layouts/CustomerMobileShell";
import { patchAccountProfile } from "../../services/accountService";
import DeliveryLocationSheet from "../../components/delivery/DeliveryLocationSheet";
import {
  getCheckoutDeliveryKilometers,
  formatDeliveryDistanceLabel,
  deliveryFeeFromDistanceKm,
  resolveDeliveryPricePerKm,
  resolveMinimumDeliveryFee,
  applyMinimumDeliveryFee,
  DELIVERY_OUT_OF_RANGE_MESSAGE,
  isDeliveryDistanceOverMax,
  getDeliveryRangeVerificationNote,
  getEffectiveDeliveryPricingSource,
  resolveFlatDeliveryFeeForCheckout,
} from "../../utils/haversineKm";
import {
  DELIVERY_NOT_AVAILABLE_AT_LOCATION,
  hasActiveDeliveryZones,
  isDeliveryZoneHardBlocked,
} from "../../utils/deliveryZones";
import { getPublicPlatformSettings } from "../../services/platformSettingsService";
import {
  getDeliveryEligibilitySummaryLine,
  getDeliveryLocationContext,
} from "../../utils/checkoutDeliverySource";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";
import { useDeliveryLocation } from "../../context/DeliveryLocationContext";
import {
  buildDeliveryAddressLine,
  getDeliveryAddressDisplay,
  getDeliveryLocationTopbarCopy,
} from "../../utils/deliveryLocationStorage";
import { resolveMapPickerPolicy } from "../../utils/mapPolicy";
import { computeVatPreview, resolveVatConfig } from "../../utils/vat";

function priceFmt(value, settings) {
  return formatMoney(Number(value || 0), getPrimaryCurrencyCode(settings));
}

/**
 * GroceryCheckoutPage — Grocery UI (Drawer Cart) checkout.
 *
 * Reuses the EXISTING public order endpoint:
 *
 *     POST /api/public/orders/:slug   (via `submitPublicOrder`)
 *
 * No new backend controller, no new route, no new validation. The
 * grocery cart items are mapped into the exact same payload shape the
 * restaurant checkout already posts — the backend continues to own all
 * pricing (it recomputes from the DB regardless of what the client
 * sends). This keeps the flow safe and backward compatible.
 *
 * Scope of this page (NOT implemented here per build brief):
 *   - No payment gateway flow (MontyPay / card). Payment method is
 *     hard-coded to `"cash"` which maps to cash-on-delivery on the
 *     backend.
 *   - No grocery-specific controller, no new API, no stock logic.
 *   - No `source: "grocery"` field. Today's `PublicOrderController`
 *     does not validate such a key, so we omit it to stay safe.
 *
 * Flow:
 *   1. Load restaurant snapshot via `getPublicMenu(slug)`.
 *   2. Render a mobile-first form (name, phone, address, notes) and
 *      a live order summary pulled from `useGroceryCart(slug)`.
 *   3. On submit, post the payload to the public order endpoint.
 *   4. On success: clear the grocery cart and show an inline success
 *      state with order number, total, Track Order and Back to Shop.
 *   5. On failure: keep the user's entered data intact and render a
 *      readable error banner.
 */

function RestaurantLogo({ src, name }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  const initial = String(name || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {showImage ? (
        <img
          src={src}
          alt={name || "Shop"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-base font-black text-red-700">{initial}</span>
      )}
    </div>
  );
}

function FieldLabel({ children, required }) {
  return (
    <label className="mb-2 block text-sm font-bold text-slate-800">
      {children}
      {required ? <span className="ml-1 text-rose-500">*</span> : null}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, error, type = "text", disabled }) {
  return (
    <>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
            : "border-slate-200 focus:border-red-500 focus:ring-red-100"
        }`}
      />
      {error ? (
        <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>
      ) : null}
    </>
  );
}

function TextArea({ value, onChange, placeholder, rows = 3, error, disabled }) {
  return (
    <>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
            : "border-slate-200 focus:border-red-500 focus:ring-red-100"
        }`}
      />
      {error ? (
        <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>
      ) : null}
    </>
  );
}

function SuccessView({
  orderNumber,
  total,
  shopName,
  shopSlug,
  onBack,
  currencySettings,
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-10">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="h-8 w-8"
        >
          <path
            d="M5 12.5l4.5 4.5L19 7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
        Order placed
      </p>
      <h1 className="mt-2 text-3xl font-black text-slate-900">
        Thanks for your order!
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {shopName ? `${shopName} has received your order.` : "Your order has been received."}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 text-left">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Order #
          </p>
          <p className="mt-1 break-all text-sm font-extrabold text-slate-900">
            {orderNumber || "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Total
          </p>
          <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900">
            {priceFmt(total, currencySettings)}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {orderNumber ? (
          <Link
            to={`/track-order/${encodeURIComponent(orderNumber)}`}
            className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)]"
          >
            Track order
          </Link>
        ) : null}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
        >
          Back to shop
        </button>
      </div>

      <p className="mt-4 text-[11px] text-slate-400">
        Shop:{" "}
        <Link
          to={`/shop/${shopSlug}`}
          className="font-semibold text-slate-600 underline-offset-2 hover:underline"
        >
          /shop/{shopSlug}
        </Link>
      </p>
    </div>
  );
}

export default function GroceryCheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const cart = useGroceryCart(slug);

  const checkoutReturnPath = `${location.pathname}${location.search || ""}`;

  const [restaurant, setRestaurant] = useState(null);
  const [platformSettings, setPlatformSettings] = useState(null);
  const [loadingRestaurant, setLoadingRestaurant] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);

  const { sessionLoading, isCustomer, savedAddresses, customerUser } =
    useCustomerCheckoutContext();
  const { deliveryLocation } = useDeliveryLocation();
  const deliveryTopbarCopy = useMemo(
    () => getDeliveryLocationTopbarCopy(deliveryLocation),
    [deliveryLocation]
  );

  /** manual = typed address; saved = selected saved row (customer only). */
  const [deliveryAddressMode, setDeliveryAddressMode] = useState("manual");
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState(null);
  const deliveryCoords =
    Number.isFinite(Number(deliveryLocation?.lat)) &&
    Number.isFinite(Number(deliveryLocation?.lng))
      ? {
          lat: Number(deliveryLocation.lat),
          lng: Number(deliveryLocation.lng),
        }
      : null;

  const deliveryPricing = useMemo(
    () => getEffectiveDeliveryPricingSource(restaurant, platformSettings),
    [restaurant, platformSettings]
  );
  const mapPickerPolicy = useMemo(
    () =>
      resolveMapPickerPolicy({
        restaurant,
        platformSettings,
      }),
    [restaurant, platformSettings]
  );

  const checkoutDeliveryMetrics = useMemo(() => {
    if (!restaurant) {
      return {
        km: null,
        distanceLabel: null,
        isOverMax: false,
        deliveryRangeNote: null,
      };
    }
    const km = getCheckoutDeliveryKilometers({
      restaurant,
      deliveryAddressMode,
      selectedSavedAddressId,
      savedAddresses,
      deliveryCoords,
    });
    if (km == null) {
      return {
        km: null,
        distanceLabel: null,
        isOverMax: false,
        deliveryRangeNote: getDeliveryRangeVerificationNote({
          km: null,
          pricingSource: deliveryPricing,
        }),
      };
    }
    const isOverMax = isDeliveryDistanceOverMax(km, deliveryPricing);
    return {
      km,
      distanceLabel: formatDeliveryDistanceLabel(km),
      isOverMax,
      deliveryRangeNote: isOverMax
        ? null
        : getDeliveryRangeVerificationNote({ km, pricingSource: deliveryPricing }),
    };
  }, [
    restaurant,
    deliveryAddressMode,
    selectedSavedAddressId,
    savedAddresses,
    deliveryCoords,
    deliveryPricing,
  ]);

  const groceryZoneBlocked = useMemo(
    () =>
      isDeliveryZoneHardBlocked("delivery", restaurant, {
        deliveryAddressMode,
        selectedSavedAddressId,
        savedAddresses,
        deliveryCoords,
      }),
    [
      restaurant,
      deliveryAddressMode,
      selectedSavedAddressId,
      savedAddresses,
      deliveryCoords,
    ]
  );

  const groceryDistanceOverMax = useMemo(
    () => isDeliveryDistanceOverMax(checkoutDeliveryMetrics.km, deliveryPricing),
    [checkoutDeliveryMetrics.km, deliveryPricing]
  );

  const groceryDeliveryBlocked = useMemo(
    () => groceryZoneBlocked || groceryDistanceOverMax,
    [groceryZoneBlocked, groceryDistanceOverMax]
  );

  const groceryLocationContext = useMemo(
    () =>
      getDeliveryLocationContext({
        deliveryAddressMode,
        selectedSavedAddressId,
        savedAddresses,
        deliveryCoords,
        customerAddressText: form.customer_address,
      }),
    [
      deliveryAddressMode,
      selectedSavedAddressId,
      savedAddresses,
      deliveryCoords,
      form.customer_address,
    ]
  );

  const groceryEligibilityPanel = useMemo(
    () =>
      getDeliveryEligibilitySummaryLine({
        deliveryZoneBlocked: groceryZoneBlocked,
        deliveryDistanceBlocked: groceryDistanceOverMax,
        km: checkoutDeliveryMetrics.km,
        pricingSource: deliveryPricing,
        restaurant,
      }),
    [
      groceryZoneBlocked,
      groceryDistanceOverMax,
      checkoutDeliveryMetrics.km,
      deliveryPricing,
      restaurant,
    ]
  );

  const groceryBlockHint = groceryZoneBlocked
    ? DELIVERY_NOT_AVAILABLE_AT_LOCATION
    : groceryDistanceOverMax
      ? DELIVERY_OUT_OF_RANGE_MESSAGE
      : null;

  const [guestAcknowledged, setGuestAcknowledged] = useState(false);
  const [customerPhoneEdit, setCustomerPhoneEdit] = useState(false);
  const customerPrefillApplied = useRef(false);

  useEffect(() => {
    customerPrefillApplied.current = false;
  }, [slug]);

  useEffect(() => {
    if (!isCustomer || !customerUser || customerPrefillApplied.current) return;
    customerPrefillApplied.current = true;
    setForm((prev) => ({
      ...prev,
      customer_name: customerUser.name || prev.customer_name,
      customer_phone: customerUser.phone || prev.customer_phone,
    }));
  }, [isCustomer, customerUser]);

  useEffect(() => {
    if (!deliveryLocation) return;

    const source = String(deliveryLocation.source || "").toLowerCase();
    const addressId = Number(deliveryLocation.address_id || deliveryLocation.id);
    const hasSavedSource =
      source === "saved_address" && Number.isFinite(addressId) && addressId > 0;

    setDeliveryAddressMode(hasSavedSource ? "saved" : "manual");
    setSelectedSavedAddressId(hasSavedSource ? addressId : null);
    setForm((prev) => ({
      ...prev,
      customer_address: buildDeliveryAddressLine(deliveryLocation) || prev.customer_address,
      customer_name: prev.customer_name || deliveryLocation.receiver_name || "",
      customer_phone: prev.customer_phone || deliveryLocation.receiver_phone || "",
    }));
  }, [deliveryLocation]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const [successState, setSuccessState] = useState(null);

  // Promo-code state. `applied` is the backend-validated payload we
  // render from (discount + final_total). The server is the single
  // source of truth for these numbers — we never trust a locally
  // computed discount.
  const [promoInput, setPromoInput] = useState("");
  const [promoApplying, setPromoApplying] = useState(false);
  const [promoError, setPromoError] = useState(null);
  const [promoApplied, setPromoApplied] = useState(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    async function load() {
      setLoadingRestaurant(true);
      setLoadError(null);
      try {
        const data = await getPublicMenu(slug);
        if (cancelled) return;
        if (!data || data.success === false) {
          setLoadError(data?.message || "Shop not found.");
          setRestaurant(null);
        } else {
          setRestaurant(data.restaurant || null);
        }
      } catch (err) {
        if (cancelled) return;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load this shop.";
        setLoadError(msg);
        setRestaurant(null);
      } finally {
        if (!cancelled) setLoadingRestaurant(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    let alive = true;
    getPublicPlatformSettings({ force: true }).then((s) => {
      if (alive) setPlatformSettings(s);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  // Empty-cart guard. If the cart becomes empty and we are NOT showing
  // the post-submit success screen, return to the shop. The success
  // screen lives on after `clearCart()` so the thank-you view remains.
  useEffect(() => {
    if (successState) return;
    if (loadingRestaurant) return;
    if (cart.itemCount === 0) {
      navigate(`/shop/${slug}`, { replace: true });
    }
  }, [cart.itemCount, loadingRestaurant, navigate, slug, successState]);

  const deliveryFee = useMemo(() => {
    if (!restaurant) return 0;

    if (
      checkoutDeliveryMetrics.km != null &&
      Number.isFinite(checkoutDeliveryMetrics.km) &&
      !checkoutDeliveryMetrics.isOverMax
    ) {
      const rate = resolveDeliveryPricePerKm(deliveryPricing);
      const baseDistanceFee = deliveryFeeFromDistanceKm(
        checkoutDeliveryMetrics.km,
        rate
      );
      if (baseDistanceFee != null) {
        return applyMinimumDeliveryFee(
          baseDistanceFee,
          resolveMinimumDeliveryFee(deliveryPricing)
        );
      }
    }

    return resolveFlatDeliveryFeeForCheckout(restaurant, platformSettings);
  }, [
    restaurant,
    platformSettings,
    deliveryPricing,
    checkoutDeliveryMetrics.km,
    checkoutDeliveryMetrics.isOverMax,
  ]);

  const showLocationFallbackZeroWarning =
    (checkoutDeliveryMetrics.km == null ||
      !Number.isFinite(checkoutDeliveryMetrics.km)) &&
    Number(deliveryFee) === 0;

  // Promo validation is item-subtotal only, matching PublicOrderController.
  const subtotalBeforeDiscount = useMemo(
    () => Number(cart.total || 0),
    [cart.total]
  );

  // Discount amount trusted from the backend response. If the cart
  // changes after apply, we clear the applied promo (see effect
  // below) so the customer can't exceed the server-validated amount
  // by simply adding more items.
  const discountAmount = useMemo(() => {
    if (!promoApplied) return 0;
    const raw = Number(promoApplied.discount);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.min(raw, subtotalBeforeDiscount);
  }, [promoApplied, subtotalBeforeDiscount]);

  const vatConfig = useMemo(() => resolveVatConfig(restaurant), [restaurant]);
  const vatPreview = useMemo(
    () =>
      computeVatPreview({
        subtotal: subtotalBeforeDiscount,
        deliveryFee,
        discountAmount,
        vatConfig,
      }),
    [subtotalBeforeDiscount, deliveryFee, discountAmount, vatConfig]
  );
  const total = useMemo(() => Math.max(0, Number(vatPreview.total || 0)), [vatPreview.total]);

  // If the cart changes after a promo was applied, invalidate the preview so the UI
  // never shows a stale / no-longer-valid discount.
  useEffect(() => {
    if (!promoApplied) return;
    const priorSubtotal = Number(promoApplied.subtotal);
    if (!Number.isFinite(priorSubtotal)) return;
    const drift = Math.abs(priorSubtotal - subtotalBeforeDiscount);
    if (drift > 0.009) {
      setPromoApplied(null);
      setPromoError("Cart changed. Re-apply your promo to refresh the discount.");
    }
  }, [subtotalBeforeDiscount, promoApplied]);

  const updateField = useCallback((key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    setSubmitError(null);
  }, []);

  const handleApplyPromo = useCallback(async () => {
    if (promoApplying) return;
    const code = promoInput.trim();
    if (!code) {
      setPromoError("Enter a promo code.");
      return;
    }
    if (!slug) {
      setPromoError("Shop not ready yet.");
      return;
    }
    if (subtotalBeforeDiscount <= 0) {
      setPromoError("Add items to your cart first.");
      return;
    }

    setPromoApplying(true);
    setPromoError(null);
    try {
      const res = await applyPromoCode({
        code,
        slug,
        subtotal: Number(subtotalBeforeDiscount.toFixed(2)),
      });
      if (!res || res.success !== true) {
        const msg = res?.message || "Could not apply this promo code.";
        setPromoApplied(null);
        setPromoError(msg);
        return;
      }
      setPromoApplied(res);
    } catch (err) {
      const validationErrors = err?.response?.data?.errors;
      const firstValidationMessage =
        validationErrors && typeof validationErrors === "object"
          ? Object.values(validationErrors)?.flat?.()?.[0]
          : null;
      const msg =
        firstValidationMessage ||
        err?.response?.data?.message ||
        err?.message ||
        "Could not apply this promo code.";
      setPromoApplied(null);
      setPromoError(msg);
    } finally {
      setPromoApplying(false);
    }
  }, [promoApplying, promoInput, slug, subtotalBeforeDiscount]);

  const handleRemovePromo = useCallback(() => {
    setPromoApplied(null);
    setPromoError(null);
    setPromoInput("");
  }, []);

  const validate = useCallback(() => {
    const next = {};
    const effName =
      isCustomer && (customerUser?.name || "").trim()
        ? (customerUser.name || "").trim()
        : form.customer_name.trim();
    if (!effName) next.customer_name = "Please enter your name.";

    const profilePhone = (customerUser?.phone || "").trim();
    const effPhone =
      isCustomer && profilePhone && !customerPhoneEdit
        ? profilePhone
        : form.customer_phone.trim();
    if (!effPhone) next.customer_phone = "Please enter your phone number.";

    const hasLocation =
      Boolean(deliveryLocation?.address) ||
      Boolean(deliveryLocation?.street) ||
      (Number.isFinite(Number(deliveryLocation?.lat)) &&
        Number.isFinite(Number(deliveryLocation?.lng)));

    if (!hasLocation) {
      next.delivery_location = "Please select a delivery address.";
    }

    if (groceryZoneBlocked) {
      next.delivery_range = DELIVERY_NOT_AVAILABLE_AT_LOCATION;
    } else if (groceryDistanceOverMax) {
      next.delivery_range = DELIVERY_OUT_OF_RANGE_MESSAGE;
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }, [
    form,
    isCustomer,
    customerUser,
    customerPhoneEdit,
    deliveryLocation,
    groceryZoneBlocked,
    groceryDistanceOverMax,
  ]);

  const handleSubmit = useCallback(async () => {
    if (submitting) return;
    if (!cart.items || cart.items.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }
    if (!validate()) return;

    const submitName =
      isCustomer && (customerUser?.name || "").trim()
        ? (customerUser.name || "").trim()
        : form.customer_name.trim();
    const submitPhone =
      isCustomer && (customerUser?.phone || "").trim() && !customerPhoneEdit
        ? (customerUser.phone || "").trim()
        : form.customer_phone.trim();

    if (isCustomer && customerUser && submitPhone) {
      const nextPhone = submitPhone;
      const prevPhone = (customerUser.phone || "").trim();
      if (prevPhone !== nextPhone) {
        try {
          await patchAccountProfile({ phone: nextPhone });
        } catch (syncErr) {
          console.warn("Could not sync phone to profile:", syncErr);
        }
      }
    }

    // Promo: backend now persists promo_code + discount_amount
    // natively on the order row and increments PromoCode.used_count
    // atomically, so we send the code as a real field — no more notes
    // annotation. If the server rejects the promo (expired between
    // preview and submit, race-condition hit the usage limit, etc.)
    // we surface its message verbatim so the customer can retry.
    const promoCode = promoApplied?.code ? String(promoApplied.code) : null;

    const useSavedDelivery =
      isCustomer &&
      deliveryAddressMode === "saved" &&
      selectedSavedAddressId != null;
    const locationAddressText =
      buildDeliveryAddressLine(deliveryLocation) ||
      form.customer_address.trim();

    const payload = {
      customer_name: submitName,
      customer_phone: submitPhone,
      customer_address: locationAddressText || null,
      delivery_address: locationAddressText || null,
      delivery_instructions:
        String(deliveryLocation?.delivery_note || deliveryLocation?.instructions || "").trim() || null,
      delivery_address_line:
        String(deliveryLocation?.address_line || "").trim() || null,
      delivery_city: String(deliveryLocation?.city || "").trim() || null,
      receiver_name:
        String(deliveryLocation?.receiver_name || "").trim() || null,
      receiver_phone:
        String(deliveryLocation?.receiver_phone || "").trim() || null,
      street: String(deliveryLocation?.address_line || deliveryLocation?.street || "").trim() || null,
      delivery_street:
        String(deliveryLocation?.address_line || deliveryLocation?.street || "").trim() || null,
      building: String(deliveryLocation?.building || "").trim() || null,
      delivery_building: String(deliveryLocation?.building || "").trim() || null,
      apartment: String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() || null,
      delivery_apartment:
        String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() || null,
      delivery_floor:
        String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() ||
        null,
      delivery_note:
        String(deliveryLocation?.delivery_note || deliveryLocation?.instructions || "").trim() ||
        null,
      delivery_type: "delivery",
      payment_method: "cash",
      notes: form.notes.trim() || null,
      promo_code: promoCode,
      items: cart.items.map((line) => ({
        id: Number(line.id),
        item_name: line.name,
        name: line.name,
        quantity: Number(line.quantity) || 1,
        price: Number(line.price) || 0,
        base_price: Number(line.price) || 0,
        selected_options: [],
      })),
    };

    if (useSavedDelivery) {
      payload.address_id = selectedSavedAddressId;
    } else if (
      !useSavedDelivery &&
      deliveryCoords &&
      typeof deliveryCoords.lat === "number" &&
      typeof deliveryCoords.lng === "number"
    ) {
      payload.delivery_lat = deliveryCoords.lat;
      payload.delivery_lng = deliveryCoords.lng;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await submitPublicOrder(slug, payload);
      const order = res?.order || null;
      const orderNumber = res?.order_number || order?.order_number || null;

      // Prefer the server-computed total — it is authoritative and
      // already includes the promo discount. Falls back to our local
      // `total` only if the backend payload is missing the field.
      const serverTotal = Number(order?.total);
      const finalTotal = Number.isFinite(serverTotal) ? serverTotal : total;
      const shopName = restaurant?.name || null;

      cart.clearCart();
      setPromoApplied(null);
      setSuccessState({
        orderNumber,
        total: finalTotal,
        shopName,
      });
    } catch (err) {
      const validationErrors = err?.response?.data?.errors;
      const firstValidationMessage =
        validationErrors && typeof validationErrors === "object"
          ? Object.values(validationErrors)?.flat?.()?.[0]
          : null;
      const msg =
        firstValidationMessage ||
        err?.response?.data?.message ||
        err?.message ||
        "Something went wrong while placing your order.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    cart,
    validate,
    form,
    slug,
    total,
    restaurant,
    promoApplied,
    isCustomer,
    customerUser,
    deliveryAddressMode,
    selectedSavedAddressId,
    deliveryCoords,
  ]);

  const shopName = restaurant?.name || "Shop";
  const shopLogo = restaurant?.logo || null;

  const fmt = useCallback(
    (v) => priceFmt(v, restaurant),
    [restaurant]
  );

  const shellTopBar = {
    cartBadgeCount: cart.itemCount,
    onCartPress: () => navigate(`/shop/${slug}`),
  };
  const shellProps = {
    topBarProps: shellTopBar,
    truthfulLocationLabel: true,
    discoverLocationPrefix: deliveryTopbarCopy.prefix,
    discoverLocationEmphasis: deliveryTopbarCopy.emphasis,
    onLocationPress: () => setDeliverySheetOpen(true),
  };

  if (loadingRestaurant) {
    return (
      <CustomerMobileShell {...shellProps}>
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <div className="flex items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-white px-4 py-12 text-sm font-semibold text-slate-500 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-red-600" />
            Loading checkout...
          </div>
        </div>
      </div>
      </CustomerMobileShell>
    );
  }

  if (loadError || !restaurant) {
    return (
      <CustomerMobileShell {...shellProps}>
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <div className="rounded-3xl border border-rose-200 bg-rose-50 px-4 py-8 text-center text-sm font-semibold text-rose-800 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
            <p>{loadError || "Shop information could not be loaded."}</p>
            <Link
              to={`/shop/${slug}`}
              className="mt-4 inline-flex items-center justify-center rounded-2xl bg-slate-900 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.18em] text-white transition hover:opacity-90"
            >
              Back to shop
            </Link>
          </div>
        </div>
      </div>
      </CustomerMobileShell>
    );
  }

  if (successState) {
    return (
      <CustomerMobileShell {...shellProps}>
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <SuccessView
            orderNumber={successState.orderNumber}
            total={successState.total}
            shopName={successState.shopName}
            shopSlug={slug}
            onBack={() => navigate(`/shop/${slug}`)}
            currencySettings={restaurant}
          />
        </div>
      </div>
      </CustomerMobileShell>
    );
  }

  return (
    <>
    <CustomerMobileShell {...shellProps}>
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 max-md:top-[var(--mobile-market-topbar-h)] border-b border-slate-200 bg-white/85 backdrop-blur md:top-0">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/shop/${slug}`)}
              aria-label="Back to shop"
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path
                  d="M12 5l-5 5 5 5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <RestaurantLogo src={shopLogo} name={shopName} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
                Checkout
              </p>
              <h1 className="truncate text-base font-black text-slate-900 sm:text-lg">
                {shopName}
              </h1>
            </div>
          </div>

          <div className="hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 text-right sm:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
            </p>
            <p className="mt-0.5 text-sm font-black tabular-nums text-red-700">
              {fmt(total)}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5 pb-10 sm:px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="space-y-4">
            {!sessionLoading && !isCustomer ? (
              <CheckoutGuestOrSignInBanner
                signInTo={checkoutReturnPath}
                guestAcknowledged={guestAcknowledged}
                onContinueAsGuest={() => setGuestAcknowledged(true)}
                disabled={submitting}
              />
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-black text-slate-900">
                {sessionLoading
                  ? "Contact"
                  : isCustomer
                    ? "Customer details"
                    : "Your details"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {sessionLoading
                  ? "Checking your account…"
                  : isCustomer
                    ? "Using your saved account info for faster checkout."
                    : "Share how the shop can reach you and where to deliver."}
              </p>

              <div className="mt-5 space-y-4">
                {sessionLoading ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-11 rounded-2xl bg-slate-100" />
                    <div className="h-11 rounded-2xl bg-slate-100" />
                  </div>
                ) : isCustomer && customerUser ? (
                  <>
                    <div className="rounded-2xl border border-emerald-100/80 bg-emerald-50/40 px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-800/90">
                        Signed in
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {customerUser.name || "—"}
                      </p>
                      {customerUser.email ? (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {customerUser.email}
                        </p>
                      ) : null}
                    </div>

                    {(customerUser.name || "").trim() ? (
                      <div>
                        <p className="mb-2 text-sm font-bold text-slate-800">
                          Name on order
                        </p>
                        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm">
                          {(customerUser.name || "").trim()}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <FieldLabel required>Name on order</FieldLabel>
                        <TextInput
                          value={form.customer_name}
                          onChange={(v) => updateField("customer_name", v)}
                          placeholder="Your name"
                          disabled={submitting}
                          error={fieldErrors.customer_name}
                        />
                      </div>
                    )}

                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <FieldLabel required={!(customerUser.phone || "").trim()}>
                          Mobile number
                        </FieldLabel>
                        {(customerUser.phone || "").trim() &&
                        !customerPhoneEdit ? (
                          <button
                            type="button"
                            onClick={() => setCustomerPhoneEdit(true)}
                            className="text-xs font-bold text-[var(--color-primary)] hover:text-[var(--color-secondary)]"
                          >
                            Change
                          </button>
                        ) : null}
                      </div>
                      {(customerUser.phone || "").trim() &&
                      !customerPhoneEdit ? (
                        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm">
                          {form.customer_phone || customerUser.phone}
                        </p>
                      ) : (
                        <>
                          <TextInput
                            value={form.customer_phone}
                            onChange={(v) => updateField("customer_phone", v)}
                            placeholder={
                              (customerUser.phone || "").trim()
                                ? "Mobile number"
                                : "Required — saved to your account"
                            }
                            disabled={submitting}
                            error={fieldErrors.customer_phone}
                          />
                          {!(customerUser.phone || "").trim() ? (
                            <p className="mt-1.5 text-[11px] text-slate-500">
                              Used for order updates. We&apos;ll save it to your
                              profile when you place the order.
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <FieldLabel required>Full name</FieldLabel>
                      <TextInput
                        value={form.customer_name}
                        onChange={(v) => updateField("customer_name", v)}
                        placeholder="Enter your name"
                        disabled={submitting}
                        error={fieldErrors.customer_name}
                      />
                    </div>

                    <div>
                      <FieldLabel required>Phone number</FieldLabel>
                      <TextInput
                        value={form.customer_phone}
                        onChange={(v) => updateField("customer_phone", v)}
                        placeholder="03 123 456"
                        disabled={submitting}
                        error={fieldErrors.customer_phone}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Delivery location
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Choose where your order should be delivered.
                    </p>
                    {hasActiveDeliveryZones(restaurant?.delivery_zones) ? (
                      <p
                        className="mt-2 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-2 text-xs text-slate-600"
                        role="status"
                      >
                        This shop uses defined delivery areas. We check
                        your location against those areas.
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeliverySheetOpen(true)}
                      disabled={submitting}
                      className="customer-btn customer-btn--secondary mt-2 w-full sm:w-auto"
                    >
                      {deliveryLocation ? "Change delivery address" : "Select delivery address"}
                    </button>
                    {deliveryLocation ? (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                          {deliveryLocation.label || "Selected address"}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {getDeliveryAddressDisplay(deliveryLocation)}
                        </p>
                        {deliveryLocation.delivery_note || deliveryLocation.instructions ? (
                          <p className="mt-1 text-xs text-slate-500">
                            {deliveryLocation.delivery_note || deliveryLocation.instructions}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    {checkoutDeliveryMetrics.distanceLabel ? (
                      <p
                        className="mt-2 text-xs font-semibold text-slate-800"
                        role="status"
                      >
                        {checkoutDeliveryMetrics.distanceLabel}
                      </p>
                    ) : null}
                    {groceryBlockHint ? (
                      <p
                        className="mt-2 text-xs font-semibold text-rose-800"
                        role="alert"
                      >
                        {groceryBlockHint}
                      </p>
                    ) : checkoutDeliveryMetrics.deliveryRangeNote ? (
                      <p
                        className="mt-2 text-xs font-semibold text-amber-800"
                        role="status"
                      >
                        {checkoutDeliveryMetrics.deliveryRangeNote}
                      </p>
                    ) : null}
                  </div>

                  {fieldErrors.delivery_location ? (
                    <p className="text-xs font-semibold text-rose-600">
                      {fieldErrors.delivery_location}
                    </p>
                  ) : null}
                </div>

                <div>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <TextArea
                    value={form.notes}
                    onChange={(v) => updateField("notes", v)}
                    placeholder="Anything the shop should know?"
                    rows={2}
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-slate-900">
                  Order summary
                </h2>
                <span className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-red-700">
                  {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
                </span>
              </div>

              {cart.items.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs font-semibold text-slate-500">
                  Your cart is empty.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {cart.items.map((line) => (
                    <li
                      key={line.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="line-clamp-2 text-sm font-extrabold text-slate-900">
                            {line.name}
                          </h3>
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">
                            {fmt(line.price)} · Line{" "}
                            {fmt(line.price * line.quantity)}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => cart.decreaseQty(line.id)}
                            disabled={submitting}
                            aria-label={`Decrease ${line.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 bg-white text-red-700 shadow-sm transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            >
                              <path
                                d="M4 8h8"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                          </button>
                          <span className="min-w-[1.5rem] text-center text-sm font-black tabular-nums text-slate-900">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => cart.increaseQty(line.id)}
                            disabled={submitting}
                            aria-label={`Increase ${line.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-sm transition hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                          >
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            >
                              <path
                                d="M8 4v8M4 8h8"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  Promo code
                </p>
                {promoApplied ? (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-emerald-700">
                        {promoApplied.code}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-700/80">
                        -{fmt(discountAmount)} applied
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      disabled={submitting}
                      className="inline-flex items-center justify-center rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex items-stretch gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        if (promoError) setPromoError(null);
                      }}
                      placeholder="Enter code"
                      disabled={promoApplying || submitting}
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold uppercase tracking-[0.1em] text-slate-900 shadow-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleApplyPromo();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      disabled={
                        promoApplying ||
                        submitting ||
                        !promoInput.trim() ||
                        subtotalBeforeDiscount <= 0
                      }
                      aria-busy={promoApplying ? "true" : "false"}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {promoApplying ? (
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : null}
                      <span>{promoApplying ? "Applying" : "Apply"}</span>
                    </button>
                  </div>
                )}
                {promoError ? (
                  <p className="mt-2 text-[11px] font-semibold text-rose-600">
                    {promoError}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-3 sm:px-3.5">
                  <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                    Your delivery
                  </p>
                  <p className="mt-1.5 text-xs font-bold text-slate-800">
                    {groceryLocationContext.sourceLabel}
                  </p>
                  {groceryLocationContext.sourceDetail ? (
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                      {groceryLocationContext.sourceDetail}
                    </p>
                  ) : null}
                  <div className="mt-2 space-y-1 border-t border-slate-200/80 pt-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500">Distance</span>
                      <span className="max-w-[60%] text-right font-semibold text-slate-800">
                        {checkoutDeliveryMetrics.distanceLabel || "—"}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500">
                        {checkoutDeliveryMetrics.km != null &&
                        Number.isFinite(checkoutDeliveryMetrics.km)
                          ? "Estimated delivery fee"
                          : "Delivery fee"}
                      </span>
                      <span className="font-bold tabular-nums text-slate-900">
                        {fmt(deliveryFee)}
                      </span>
                    </div>
                    <p
                      className={`pt-0.5 text-xs font-semibold leading-snug ${
                        groceryEligibilityPanel.tone === "error"
                          ? "text-rose-800"
                          : groceryEligibilityPanel.tone === "warn"
                            ? "text-amber-800"
                            : groceryEligibilityPanel.tone === "ok"
                              ? "text-emerald-800"
                              : "text-slate-600"
                      }`}
                      role="status"
                    >
                      {groceryEligibilityPanel.text}
                    </p>
                    {showLocationFallbackZeroWarning ? (
                      <p className="pt-0.5 text-xs font-semibold leading-snug text-amber-800">
                        Delivery fee will be confirmed by the business.
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {fmt(cart.total)}
                  </span>
                </div>
                {discountAmount > 0 ? (
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-700">
                      Promo discount
                      {promoApplied?.code ? (
                        <span className="ml-1 text-[11px] font-black uppercase tracking-[0.12em] text-emerald-600">
                          {promoApplied.code}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-black tabular-nums text-emerald-700">
                      -{fmt(discountAmount)}
                    </span>
                  </div>
                ) : null}
                {vatConfig.enabled ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      {vatConfig.included ? "VAT included" : vatConfig.label} ({vatConfig.percentage}%)
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {fmt(vatPreview.vatAmount)}
                    </span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-base font-black text-slate-900">
                    Total
                  </span>
                  <span className="text-xl font-black tabular-nums text-slate-900">
                    {fmt(total)}
                  </span>
                </div>
              </div>

              <div className="mt-3 rounded-2xl bg-red-50/60 px-3 py-2 text-[11px] font-semibold text-red-800">
                Payment on delivery · Cash
              </div>

              {fieldErrors.delivery_range ? (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                >
                  {fieldErrors.delivery_range}
                </div>
              ) : null}

              {submitError ? (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                >
                  {submitError}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleSubmit}
                title={groceryBlockHint || undefined}
                disabled={
                  submitting || cart.itemCount === 0 || groceryDeliveryBlocked
                }
                aria-busy={submitting ? "true" : "false"}
                className="customer-btn customer-btn--primary mt-4 w-full min-h-[3rem] gap-2 text-sm"
              >
                {submitting ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : null}
                <span>{submitting ? "Placing order..." : "Place order"}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate(`/shop/${slug}`)}
                disabled={submitting}
                className="customer-btn customer-btn--secondary mt-2 w-full"
              >
                Back to shop
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
    </CustomerMobileShell>
    <DeliveryLocationSheet
      isOpen={deliverySheetOpen}
      onClose={() => setDeliverySheetOpen(false)}
      savedAddresses={isCustomer ? savedAddresses : []}
      requireReceiverPhone={!isCustomer}
      mapPickerEnabled={mapPickerPolicy.enabled}
      googleMapsApiKey={mapPickerPolicy.apiKey}
      mapConfigured={mapPickerPolicy.configured}
      mapFallbackCenter={
        Number.isFinite(Number(restaurant?.store_lat)) &&
        Number.isFinite(Number(restaurant?.store_lng))
          ? {
              lat: Number(restaurant.store_lat),
              lng: Number(restaurant.store_lng),
            }
          : null
      }
      onSaved={(nextLocation) => {
        setFieldErrors((prev) => ({
          ...prev,
          delivery_location: "",
          customer_address: "",
          delivery_range: "",
        }));
        if (!nextLocation) return;
        setForm((prev) => ({
          ...prev,
          customer_address:
            buildDeliveryAddressLine(nextLocation) || prev.customer_address,
        }));
      }}
    />
    </>
  );
}

