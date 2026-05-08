import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { usePageInitialFetch } from "../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../components/PageLoadState";
import { patchAccountProfile } from "../services/accountService";
import { useCart } from "../context/CartContext";
import VerifiedBadge from "../components/VerifiedBadge";
import { createCheckoutSession } from "../services/checkoutService";
import { normalizeModifiers, renderModifiers } from "../utils/modifierDisplay";
import { useCustomerCheckoutContext } from "../hooks/useCustomerCheckoutContext";
import CheckoutGuestOrSignInBanner from "../components/checkout/CheckoutGuestOrSignInBanner";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import DeliveryLocationSheet from "../components/delivery/DeliveryLocationSheet";
import {
  getCheckoutDeliveryKilometers,
  deliveryFeeFromDistanceKm,
  formatDeliveryDistanceLabel,
  resolveDeliveryPricePerKm,
  resolveMinimumDeliveryFee,
  applyMinimumDeliveryFee,
  DELIVERY_OUT_OF_RANGE_MESSAGE,
  isDeliveryDistanceOverMax,
  getDeliveryRangeVerificationNote,
  getEffectiveDeliveryPricingSource,
  resolveFlatDeliveryFeeForCheckout,
} from "../utils/haversineKm";
import {
  DELIVERY_NOT_AVAILABLE_AT_LOCATION,
  hasActiveDeliveryZones,
  isDeliveryZoneHardBlocked,
} from "../utils/deliveryZones";
import {
  getDeliveryEligibilitySummaryLine,
  getDeliveryLocationContext,
} from "../utils/checkoutDeliverySource";
import { getPublicPlatformSettings } from "../services/platformSettingsService";
import { formatMoney, getPrimaryCurrencyCode } from "../utils/currency";
import { useDeliveryLocation } from "../context/DeliveryLocationContext";
import {
  buildDeliveryAddressLine,
  getDeliveryAddressDisplay,
  getDeliveryLocationTopbarCopy,
} from "../utils/deliveryLocationStorage";
import { resolveMapPickerPolicy } from "../utils/mapPolicy";
import { computeVatPreview, resolveVatConfig } from "../utils/vat";

function formatCurrency(value, settings) {
  return formatMoney(Number(value || 0), getPrimaryCurrencyCode(settings));
}

function normalizeDeliveryTypeForApi(value) {
  if (value === "dine_in") return "table";
  return value;
}

function getCartItemMenuItemId(item) {
  const directId = Number(item?.item_id || item?.menu_item_id);

  if (Number.isInteger(directId) && directId > 0) {
    return directId;
  }

  const rawId = String(item?.id || "");
  const baseId = Number(rawId.split("-")[0]);

  return Number.isInteger(baseId) && baseId > 0 ? baseId : item?.id;
}

function getCartItemBaseName(item) {
  return item?.item_name || String(item?.name || "Item").replace(/\s*\([^)]*\)\s*$/, "") || "Item";
}

function normalizePublicPaymentMethods(restaurant) {
  const configured = Array.isArray(restaurant?.payment_methods)
    ? restaurant.payment_methods
    : [];

  if (configured.length > 0) {
    return configured
      .map((method) => {
        const type = String(method?.type || "").trim().toLowerCase();

        if (type === "cod") {
          return {
            value: "cash",
            label: method?.name || "Cash",
            hint: method?.instructions || "Pay on delivery / pickup",
          };
        }

        if (type === "whish_money") {
          return {
            value: "whish_money",
            label: method?.name || "Whish Money",
            hint: method?.instructions || "Manual local payment",
          };
        }

        if (type === "card") {
          return {
            value: "card",
            label: method?.name || "MontyPay",
            hint: method?.instructions || "Card / online payment",
          };
        }

        return null;
      })
      .filter(Boolean);
  }

  const methods = [];

  if (restaurant?.cash ?? true) {
    methods.push({
      value: "cash",
      label: "Cash",
      hint: "Pay on delivery / pickup",
    });
  }

  if (restaurant?.whish_money ?? false) {
    methods.push({
      value: "whish_money",
      label: "Whish Money",
      hint: "Manual local payment",
    });
  }

  if (restaurant?.monty_pay ?? false) {
    methods.push({
      value: "card",
      label: "MontyPay",
      hint: "Card / online payment",
    });
  }

  if (methods.length === 0) {
    methods.push({
      value: "cash",
      label: "Cash",
      hint: "Pay on delivery / pickup",
    });
  }

  return methods;
}

function parseTimeToMinutes(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function getRestaurantLocalMinutes(restaurant, date = new Date()) {
  const timezone =
    restaurant?.timezone ||
    restaurant?.time_zone ||
    restaurant?.restaurant_timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    }).formatToParts(date);

    const hours = Number(parts.find((part) => part.type === "hour")?.value);
    const minutes = Number(parts.find((part) => part.type === "minute")?.value);

    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      return hours * 60 + minutes;
    }
  } catch (error) {
    console.warn("Failed to resolve restaurant local time:", error);
  }

  return date.getHours() * 60 + date.getMinutes();
}

function getEffectiveRestaurantOpenState(restaurant, now = new Date()) {
  const openingMinutes = parseTimeToMinutes(restaurant?.opening_time);
  const closingMinutes = parseTimeToMinutes(restaurant?.closing_time);

  if (openingMinutes == null || closingMinutes == null) {
    return restaurant?.is_open === undefined ? true : Boolean(restaurant?.is_open);
  }

  const currentMinutes = getRestaurantLocalMinutes(restaurant, now);

  if (openingMinutes === closingMinutes) return true;

  if (openingMinutes < closingMinutes) {
    return currentMinutes >= openingMinutes && currentMinutes <= closingMinutes;
  }

  return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
}

export default function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    cart,
    subtotal,
    itemCount,
    clearCart,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
  } = useCart();

  const [restaurant, setRestaurant] = useState(null);
  const [platformSettings, setPlatformSettings] = useState(null);
  const {
    ready: checkoutReady,
    loading: loadingRestaurant,
    error: restaurantLoadError,
    refreshError: restaurantRefreshError,
    run: runCheckoutFetch,
  } = usePageInitialFetch();
  const [submitting, setSubmitting] = useState(false);
  const [scheduleNow, setScheduleNow] = useState(() => Date.now());

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    delivery_type: "delivery",
    payment_method: "cash",
    notes: "",
    table_number: "",
  });

  const [errors, setErrors] = useState({});

  const { sessionLoading, isCustomer, savedAddresses, customerUser } =
    useCustomerCheckoutContext();
  const { deliveryLocation } = useDeliveryLocation();
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);

  const checkoutReturnPath = `${location.pathname}${location.search || ""}`;
  const [guestAcknowledged, setGuestAcknowledged] = useState(false);
  const [customerPhoneEdit, setCustomerPhoneEdit] = useState(false);
  const deliveryTopbarCopy = useMemo(
    () => getDeliveryLocationTopbarCopy(deliveryLocation),
    [deliveryLocation]
  );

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
    if (form.delivery_type !== "delivery" || !restaurant) {
      return {
        km: null,
        distanceLabel: null,
        distanceBasedFee: null,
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
        distanceBasedFee: null,
        isOverMax: false,
        deliveryRangeNote: getDeliveryRangeVerificationNote({
          km: null,
          pricingSource: deliveryPricing,
        }),
      };
    }
    const pricePerKm = resolveDeliveryPricePerKm(deliveryPricing);
    const raw = deliveryFeeFromDistanceKm(km, pricePerKm);
    const distanceBasedFee = applyMinimumDeliveryFee(
      raw,
      resolveMinimumDeliveryFee(deliveryPricing)
    );
    const isOverMax = isDeliveryDistanceOverMax(km, deliveryPricing);
    return {
      km,
      distanceLabel: formatDeliveryDistanceLabel(km),
      distanceBasedFee,
      isOverMax,
      deliveryRangeNote: isOverMax
        ? null
        : getDeliveryRangeVerificationNote({ km, pricingSource: deliveryPricing }),
    };
  }, [
    form.delivery_type,
    restaurant,
    deliveryAddressMode,
    selectedSavedAddressId,
    savedAddresses,
    deliveryCoords,
    deliveryPricing,
  ]);

  const deliveryDistanceBlocked = useMemo(
    () =>
      form.delivery_type === "delivery" &&
      isDeliveryDistanceOverMax(checkoutDeliveryMetrics.km, deliveryPricing),
    [form.delivery_type, checkoutDeliveryMetrics.km, deliveryPricing]
  );

  const deliveryZoneBlocked = useMemo(
    () =>
      isDeliveryZoneHardBlocked(form.delivery_type, restaurant, {
        deliveryAddressMode,
        selectedSavedAddressId,
        savedAddresses,
        deliveryCoords,
      }),
    [
      form.delivery_type,
      restaurant,
      deliveryAddressMode,
      selectedSavedAddressId,
      savedAddresses,
      deliveryCoords,
    ]
  );

  const deliveryLocationContext = useMemo(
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

  const deliveryEligibilityPanel = useMemo(
    () =>
      getDeliveryEligibilitySummaryLine({
        deliveryZoneBlocked,
        deliveryDistanceBlocked,
        km: checkoutDeliveryMetrics.km,
        pricingSource: deliveryPricing,
        restaurant,
      }),
    [
      deliveryZoneBlocked,
      deliveryDistanceBlocked,
      checkoutDeliveryMetrics.km,
      deliveryPricing,
      restaurant,
    ]
  );

  const deliveryBlockHint =
    deliveryZoneBlocked
      ? DELIVERY_NOT_AVAILABLE_AT_LOCATION
      : deliveryDistanceBlocked
        ? DELIVERY_OUT_OF_RANGE_MESSAGE
        : null;

  useEffect(() => {
    if (form.delivery_type !== "delivery") {
      setDeliveryAddressMode("manual");
      setSelectedSavedAddressId(null);
    }
  }, [form.delivery_type]);

  useEffect(() => {
    if (form.delivery_type !== "delivery") return;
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
  }, [form.delivery_type, deliveryLocation]);

  const loadRestaurant = useCallback(async () => {
    await runCheckoutFetch(
      async () => {
        setErrors({});

        const res = await api.get(`/public/menu/${slug}`);
        const restaurantData = res?.data?.restaurant || null;
        setRestaurant(restaurantData);

        const deliveryEnabled = Boolean(restaurantData?.enable_delivery ?? true);
        const pickupEnabled = Boolean(restaurantData?.enable_pickup ?? true);
        const tableEnabled = Boolean(restaurantData?.enable_table_order ?? true);

        const defaultDeliveryType = deliveryEnabled
          ? "delivery"
          : pickupEnabled
          ? "pickup"
          : tableEnabled
          ? "dine_in"
          : "delivery";

        const availableMethods = normalizePublicPaymentMethods(restaurantData);
        const defaultPaymentMethod = availableMethods[0]?.value || "cash";

        setForm((prev) => ({
          ...prev,
          delivery_type: defaultDeliveryType,
          payment_method: defaultPaymentMethod,
        }));
        return restaurantData;
      },
      { silent: false, fallbackMessage: "Failed to load restaurant for checkout." }
    );
  }, [slug, runCheckoutFetch]);

  useEffect(() => {
    void loadRestaurant();
  }, [loadRestaurant]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setScheduleNow(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getPublicPlatformSettings({ force: true }).then((s) => {
      if (alive) setPlatformSettings(s);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  const availableDeliveryOptions = useMemo(() => {
    return [
      {
        value: "delivery",
        label: "Delivery",
        hint: "Send to address",
        enabled: Boolean(restaurant?.enable_delivery ?? true),
      },
      {
        value: "pickup",
        label: "Pickup",
        hint: "Collect yourself",
        enabled: Boolean(restaurant?.enable_pickup ?? true),
      },
      {
        value: "dine_in",
        label: "Dine in",
        hint: "Table service",
        enabled: Boolean(restaurant?.enable_table_order ?? true),
      },
    ].filter((option) => option.enabled);
  }, [restaurant]);

  const availablePaymentMethods = useMemo(() => {
    return normalizePublicPaymentMethods(restaurant);
  }, [restaurant]);

  const deliveryFee = useMemo(() => {
    if (form.delivery_type !== "delivery") {
      return 0;
    }

    if (
      checkoutDeliveryMetrics.km != null &&
      Number.isFinite(checkoutDeliveryMetrics.km) &&
      !checkoutDeliveryMetrics.isOverMax &&
      checkoutDeliveryMetrics.distanceBasedFee != null
    ) {
      return Number(checkoutDeliveryMetrics.distanceBasedFee);
    }

    return resolveFlatDeliveryFeeForCheckout(restaurant, platformSettings);
  }, [
    form.delivery_type,
    restaurant,
    platformSettings,
    checkoutDeliveryMetrics.km,
    checkoutDeliveryMetrics.isOverMax,
    checkoutDeliveryMetrics.distanceBasedFee,
  ]);

  const showLocationFallbackZeroWarning =
    form.delivery_type === "delivery" &&
    (checkoutDeliveryMetrics.km == null ||
      !Number.isFinite(checkoutDeliveryMetrics.km)) &&
    Number(deliveryFee) === 0;

  const vatConfig = useMemo(() => resolveVatConfig(restaurant), [restaurant]);
  const vatPreview = useMemo(
    () =>
      computeVatPreview({
        subtotal,
        deliveryFee,
        discountAmount: 0,
        vatConfig,
      }),
    [subtotal, deliveryFee, vatConfig]
  );
  const total = useMemo(() => {
    return Number(vatPreview.total || 0);
  }, [vatPreview.total]);

  const minimumOrder = Number(restaurant?.min_order || 0);
  const acceptsOrders = Boolean(restaurant?.accepts_orders ?? true);
  const isOpen = useMemo(
    () => getEffectiveRestaurantOpenState(restaurant || {}, new Date(scheduleNow)),
    [restaurant, scheduleNow]
  );
  const hasCartItems = Array.isArray(cart) && cart.length > 0;
  const canSubmitOrder = acceptsOrders && isOpen && hasCartItems;

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));

    setErrors((prev) => ({
      ...prev,
      [key]: "",
      submit: "",
    }));
  }

  function validate() {
    const nextErrors = {};

    if (!cart || cart.length === 0) {
      nextErrors.submit = "Your cart is empty.";
    }

    if (!restaurant) {
      nextErrors.submit = "Restaurant data is not available.";
    }

    if (!acceptsOrders) {
      nextErrors.submit = "This restaurant is not accepting orders right now.";
    }

    if (!isOpen) {
      nextErrors.submit = "This restaurant is currently closed.";
    }

    const effectiveName =
      isCustomer && (customerUser?.name || "").trim()
        ? (customerUser.name || "").trim()
        : form.customer_name.trim();
    if (!effectiveName) {
      nextErrors.customer_name = "Please enter your name.";
    }

    const profilePhone = (customerUser?.phone || "").trim();
    const effectivePhone =
      isCustomer && profilePhone && !customerPhoneEdit
        ? profilePhone
        : form.customer_phone.trim();
    if (!effectivePhone) {
      nextErrors.customer_phone = "Please enter your phone number.";
    }

    if (!form.delivery_type.trim()) {
      nextErrors.delivery_type = "Please select a delivery preference.";
    }

    if (
      form.delivery_type === "delivery" &&
      !Boolean(restaurant?.enable_delivery ?? true)
    ) {
      nextErrors.delivery_type =
        "Delivery is not available for this restaurant.";
    }

    if (
      form.delivery_type === "pickup" &&
      !Boolean(restaurant?.enable_pickup ?? true)
    ) {
      nextErrors.delivery_type = "Pickup is not available for this restaurant.";
    }

    if (
      form.delivery_type === "dine_in" &&
      !Boolean(restaurant?.enable_table_order ?? true)
    ) {
      nextErrors.delivery_type =
        "Table ordering is not available for this restaurant.";
    }

    if (form.delivery_type === "delivery") {
      const hasLocation =
        Boolean(deliveryLocation?.address) ||
        Boolean(deliveryLocation?.street) ||
        (Number.isFinite(Number(deliveryLocation?.lat)) &&
          Number.isFinite(Number(deliveryLocation?.lng)));

      if (!hasLocation) {
        nextErrors.delivery_location = "Please select a delivery address.";
      }
    }

    if (form.delivery_type === "dine_in" && !form.table_number.trim()) {
      nextErrors.table_number = "Please enter the table number.";
    }

    if (!form.payment_method.trim()) {
      nextErrors.payment_method = "Please select a payment method.";
    }

    const allowedPaymentValues = availablePaymentMethods.map(
      (method) => method.value
    );

    if (!allowedPaymentValues.includes(form.payment_method)) {
      nextErrors.payment_method = "Selected payment method is not available.";
    }

    if (minimumOrder > 0 && Number(subtotal || 0) < minimumOrder) {
      nextErrors.submit = `Minimum order is ${formatCurrency(minimumOrder, restaurant)}.`;
    }

    if (deliveryZoneBlocked) {
      nextErrors.submit = DELIVERY_NOT_AVAILABLE_AT_LOCATION;
    } else if (deliveryDistanceBlocked) {
      nextErrors.submit = DELIVERY_OUT_OF_RANGE_MESSAGE;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();

    if (!validate()) return;

    setSubmitting(true);

    try {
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

      const useSavedDelivery =
        form.delivery_type === "delivery" &&
        isCustomer &&
        deliveryAddressMode === "saved" &&
        selectedSavedAddressId != null;
      const locationAddressText =
        buildDeliveryAddressLine(deliveryLocation) ||
        form.customer_address.trim();
      const deliveryInstructions = String(
        deliveryLocation?.delivery_note || deliveryLocation?.instructions || ""
      ).trim();

      const payload = {
        customer_name: submitName,
        customer_phone: submitPhone,
        customer_address:
          form.delivery_type === "delivery"
            ? locationAddressText || null
            : null,
        delivery_address:
          form.delivery_type === "delivery" ? locationAddressText || null : null,
        delivery_instructions:
          form.delivery_type === "delivery" ? deliveryInstructions || null : null,
        delivery_address_line:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.address_line || "").trim() || null
            : null,
        delivery_city:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.city || "").trim() || null
            : null,
        receiver_name:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.receiver_name || "").trim() || null
            : null,
        receiver_phone:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.receiver_phone || "").trim() || null
            : null,
        street:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.address_line || deliveryLocation?.street || "").trim() || null
            : null,
        delivery_street:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.address_line || deliveryLocation?.street || "").trim() || null
            : null,
        building:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.building || "").trim() || null
            : null,
        delivery_building:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.building || "").trim() || null
            : null,
        apartment:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() || null
            : null,
        delivery_apartment:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() || null
            : null,
        delivery_floor:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.floor || deliveryLocation?.apartment || "").trim() || null
            : null,
        delivery_note:
          form.delivery_type === "delivery"
            ? String(deliveryLocation?.delivery_note || deliveryLocation?.instructions || "").trim() || null
            : null,
        delivery_type: normalizeDeliveryTypeForApi(form.delivery_type),
        payment_method: form.payment_method,
        table_number:
          form.delivery_type === "dine_in" ? form.table_number.trim() : null,
        notes: form.notes.trim() || null,
        items: cart.map((item) => ({
          id: getCartItemMenuItemId(item),
          item_name: item.item_name || item.name,
          name: item.name,
          quantity: Number(item.quantity || 1),
          price: Number(item.price || 0),
          base_price: Number(item.base_price ?? item.price ?? 0),
          selected_options: Array.isArray(item.selected_options)
            ? item.selected_options
            : [],
        })),
      };

      if (useSavedDelivery) {
        payload.address_id = selectedSavedAddressId;
      } else if (
        form.delivery_type === "delivery" &&
        deliveryCoords &&
        typeof deliveryCoords.lat === "number" &&
        typeof deliveryCoords.lng === "number"
      ) {
        payload.delivery_lat = deliveryCoords.lat;
        payload.delivery_lng = deliveryCoords.lng;
      }

      const res = await api.post(`/public/orders/${slug}`, payload);

      const order = res?.data?.order || null;
      const orderNumber =
        res?.data?.order_number || order?.order_number || null;
      const restaurantName =
        order?.restaurant_name || restaurant?.name || "Restaurant";

      if (!order?.id) {
        setErrors((prev) => ({
          ...prev,
          submit: "Order was created incorrectly. Missing order id.",
        }));
        return;
      }

      // CARD / CHECKOUT FLOW
      if (form.payment_method === "card") {
        try {
          const session = await createCheckoutSession(order.id, orderNumber);

          if (session?.success && session?.redirect_url) {
            clearCart();
            window.location.href = session.redirect_url;
            return;
          }

          const message =
            session?.message || "Payment failed: No redirect URL returned.";

          setErrors((prev) => ({
            ...prev,
            submit: message,
          }));
          return;
        } catch (error) {
          console.error("Checkout session error:", error);

          const message =
            error?.response?.data?.message ||
            error?.message ||
            "Payment error while creating checkout session.";

          setErrors((prev) => ({
            ...prev,
            submit: message,
          }));
          return;
        }
      }

      // NON-CARD FLOWS
      clearCart();

      const query = new URLSearchParams();
      if (orderNumber) {
        query.set("order_number", orderNumber);
        query.set("order_id", orderNumber);
      }
      if (restaurantName) query.set("restaurant", restaurantName);

      navigate(`/order-success/${slug}?${query.toString()}`, {
        state: {
          order,
          orderNumber,
          restaurantName,
          paymentInstructions: res?.data?.payment_instructions || null,
        },
      });
    } catch (error) {
      console.error("Checkout failed:", error);

      const validationErrors = error?.response?.data?.errors;
      const firstValidationMessage =
        validationErrors && typeof validationErrors === "object"
          ? Object.values(validationErrors)?.flat?.()?.[0]
          : null;

      const message =
        firstValidationMessage ||
        error?.response?.data?.message ||
        "Something went wrong while placing the order.";

      setErrors((prev) => ({
        ...prev,
        submit: message,
      }));
    } finally {
      setSubmitting(false);
    }
  }

  const shellTopBar = {
    onCartPress: () => navigate("/cart"),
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
        <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
          <div className="mx-auto max-w-6xl">
            <PageLoadingPanel title="Checkout" message="Loading restaurant…" />
          </div>
        </div>
      </CustomerMobileShell>
    );
  }

  if (!checkoutReady) {
    return (
      <CustomerMobileShell {...shellProps}>
        <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
          <div className="mx-auto max-w-2xl space-y-6">
            <PageErrorPanel
              title="Checkout unavailable"
              message={restaurantLoadError}
              onRetry={() => void loadRestaurant()}
              retryLabel="Try again"
            />
            <div className="text-center">
              <Link
                to={`/menu/${slug}`}
                className="inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 text-sm font-black text-white transition hover:opacity-90"
              >
                Back to menu
              </Link>
            </div>
          </div>
        </div>
      </CustomerMobileShell>
    );
  }

  if (!restaurant) {
    return (
      <CustomerMobileShell {...shellProps}>
        <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
          <div className="mx-auto max-w-2xl rounded-2xl border border-red-100 bg-white p-8 text-center shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
            <p className="text-sm font-black uppercase tracking-[0.24em] text-red-500">
              Checkout unavailable
            </p>
            <h1 className="mt-3 text-3xl font-black text-slate-900">
              Restaurant information could not be loaded.
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Please return to the menu and try again.
            </p>
            <Link
              to={`/menu/${slug}`}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 text-sm font-black text-white transition hover:opacity-90"
            >
              Back to menu
            </Link>
          </div>
        </div>
      </CustomerMobileShell>
    );
  }

  return (
    <>
    <CustomerMobileShell {...shellProps}>
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100/90 px-3 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-6xl space-y-3 sm:space-y-4">
        <PageRefreshErrorBanner message={restaurantRefreshError} />

        <div className="mb-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm sm:mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-3 sm:px-4 sm:py-3.5">
            <div className="min-w-0">
              <div className="flex w-full min-w-0 items-center gap-2">
                <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold leading-tight text-slate-900 sm:text-xl">
                  {restaurant.name}
                </h1>
                {restaurant.is_verified ? <VerifiedBadge /> : null}
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {itemCount} item{itemCount === 1 ? "" : "s"} ·{" "}
                {formatCurrency(total, restaurant)}
              </p>
            </div>
          </div>

          <div className="grid gap-4 px-3 py-4 sm:px-4 sm:py-5 lg:grid-cols-[1.08fr,0.92fr] lg:px-5 lg:py-5">
            <div className="space-y-4 sm:space-y-5">
              {!sessionLoading && !isCustomer ? (
                <CheckoutGuestOrSignInBanner
                  signInTo={checkoutReturnPath}
                  guestAcknowledged={guestAcknowledged}
                  onContinueAsGuest={() => setGuestAcknowledged(true)}
                  disabled={submitting}
                />
              ) : null}

              <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3 sm:mb-5 sm:gap-4">
                  <div>
                    <h2 className="text-xl font-black text-slate-900">
                      {sessionLoading
                        ? "Contact"
                        : isCustomer
                          ? "Customer details"
                          : "Your details"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {sessionLoading
                        ? "Checking your account…"
                        : isCustomer
                          ? "Using your saved account info for faster checkout."
                          : "Share contact info so the restaurant can reach you."}
                    </p>
                  </div>

                  <Link
                    to={`/menu/${slug}`}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                  >
                    Back to menu
                  </Link>
                </div>

                {sessionLoading ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-12 rounded-2xl bg-slate-100" />
                    <div className="h-12 rounded-2xl bg-slate-100" />
                  </div>
                ) : isCustomer && customerUser ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-emerald-100/80 bg-emerald-50/35 px-4 py-4 sm:px-5">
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
                        <p className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-900">
                          {(customerUser.name || "").trim()}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <label className="mb-2 block text-sm font-bold text-slate-800">
                          Name on order
                        </label>
                        <input
                          type="text"
                          value={form.customer_name}
                          onChange={(e) =>
                            updateField("customer_name", e.target.value)
                          }
                          placeholder="Your name"
                          className={`w-full rounded-2xl border bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:bg-white focus:ring-4 ${
                            errors.customer_name
                              ? "border-red-300 focus:ring-red-100"
                              : "border-slate-200 focus:border-red-500 focus:ring-red-100"
                          }`}
                        />
                        {errors.customer_name ? (
                          <p className="mt-2 text-xs font-semibold text-red-500">
                            {errors.customer_name}
                          </p>
                        ) : null}
                      </div>
                    )}

                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-sm font-bold text-slate-800">
                          Mobile number
                        </label>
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
                        <p className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-900">
                          {form.customer_phone || customerUser.phone}
                        </p>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={form.customer_phone}
                            onChange={(e) =>
                              updateField("customer_phone", e.target.value)
                            }
                            placeholder={
                              (customerUser.phone || "").trim()
                                ? "Mobile number"
                                : "Required — saved to your account"
                            }
                            className={`w-full rounded-2xl border bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:bg-white focus:ring-4 ${
                              errors.customer_phone
                                ? "border-red-300 focus:ring-red-100"
                                : "border-slate-200 focus:border-red-500 focus:ring-red-100"
                            }`}
                          />
                          {errors.customer_phone ? (
                            <p className="mt-2 text-xs font-semibold text-red-500">
                              {errors.customer_phone}
                            </p>
                          ) : (
                            <p className="mt-1.5 text-xs text-slate-500">
                              Used for order updates. We&apos;ll save it to your
                              profile when you place the order.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-slate-800">
                        Full name
                      </label>
                      <input
                        type="text"
                        value={form.customer_name}
                        onChange={(e) =>
                          updateField("customer_name", e.target.value)
                        }
                        placeholder="Enter your name"
                        className={`w-full rounded-2xl border bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:bg-white focus:ring-4 ${
                          errors.customer_name
                            ? "border-red-300 focus:ring-red-100"
                            : "border-slate-200 focus:border-red-500 focus:ring-red-100"
                        }`}
                      />
                      {errors.customer_name ? (
                        <p className="mt-2 text-xs font-semibold text-red-500">
                          {errors.customer_name}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-slate-800">
                        Phone number
                      </label>
                      <input
                        type="text"
                        value={form.customer_phone}
                        onChange={(e) =>
                          updateField("customer_phone", e.target.value)
                        }
                        placeholder="03 123 456"
                        className={`w-full rounded-2xl border bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:bg-white focus:ring-4 ${
                          errors.customer_phone
                            ? "border-red-300 focus:ring-red-100"
                            : "border-slate-200 focus:border-red-500 focus:ring-red-100"
                        }`}
                      />
                      {errors.customer_phone ? (
                        <p className="mt-2 text-xs font-semibold text-red-500">
                          {errors.customer_phone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                <div className="mb-5">
                  <h3 className="text-xl font-black text-slate-900">
                    Delivery preference
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Choose how you want to receive your order.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {availableDeliveryOptions.map((option) => {
                    const active = form.delivery_type === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateField("delivery_type", option.value)}
                        className={`rounded-[22px] border px-4 py-4 text-left transition-all duration-150 active:scale-[0.98] ${
                          active
                            ? "border-red-500 bg-red-50 shadow-[0_16px_38px_rgba(239,68,68,0.14)] ring-1 ring-red-100"
                            : "border-slate-200 bg-slate-50/80 hover:-translate-y-0.5 hover:bg-white hover:shadow-sm"
                        }`}
                      >
                        <p className="text-sm font-black text-slate-900">
                          {option.label}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {option.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {errors.delivery_type && (
                  <p className="mt-3 text-xs font-semibold text-red-500">
                    {errors.delivery_type}
                  </p>
                )}

                {form.delivery_type === "delivery" && (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 px-4 py-3 sm:px-4">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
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
                          This restaurant uses defined delivery areas. We
                          check your location against those areas.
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
                      {deliveryBlockHint ? (
                        <p
                          className="mt-2 text-xs font-semibold text-rose-800"
                          role="alert"
                        >
                          {deliveryBlockHint}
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

                    {errors.delivery_location ? (
                      <p className="text-xs font-semibold text-red-500">
                        {errors.delivery_location}
                      </p>
                    ) : null}
                  </div>
                )}

                {form.delivery_type === "dine_in" && (
                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Table number
                    </label>
                    <input
                      type="text"
                      value={form.table_number}
                      onChange={(e) =>
                        updateField("table_number", e.target.value)
                      }
                      placeholder="Enter your table number"
                      className={`w-full rounded-2xl border bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:bg-white focus:ring-4 ${
                        errors.table_number
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-red-500 focus:ring-red-100"
                      }`}
                    />
                    {errors.table_number && (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {errors.table_number}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                <div className="mb-5">
                  <h3 className="text-xl font-black text-slate-900">
                    Payment & notes
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Select your payment method and add optional notes.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {availablePaymentMethods.map((option) => {
                    const active = form.payment_method === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateField("payment_method", option.value)}
                        className={`rounded-[22px] border px-4 py-4 text-left transition-all duration-150 active:scale-[0.98] ${
                          active
                            ? "border-[#F97360] bg-orange-50 shadow-[0_16px_38px_rgba(249,115,96,0.14)] ring-1 ring-orange-100"
                            : "border-slate-200 bg-slate-50/80 hover:-translate-y-0.5 hover:bg-white hover:shadow-sm"
                        }`}
                      >
                        <p className="text-sm font-black text-slate-900">
                          {option.label}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {option.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {errors.payment_method && (
                  <p className="mt-3 text-xs font-semibold text-red-500">
                    {errors.payment_method}
                  </p>
                )}

                <div className="mt-4">
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Order notes
                  </label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => updateField("notes", e.target.value)}
                    placeholder="Anything the restaurant should know?"
                    rows={4}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <div className="sticky top-5 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-black text-slate-900">
                      Order summary
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Review your items before placing the order.
                    </p>
                  </div>

                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                    {itemCount} item{itemCount > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-3">
                  {cart.map((item, index) => {
                    const quantity = Number(item.quantity || 1);
                    const price = Number(item.price || 0);
                    const lineTotal = quantity * price;
                    const normalizedModifiers = normalizeModifiers(item);
                    const selectedOptionsText = renderModifiers(normalizedModifiers);

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className="rounded-[22px] border border-slate-200/80 bg-slate-50/80 px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.80)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-black text-slate-900">
                              {getCartItemBaseName(item)}
                            </h4>

                            {selectedOptionsText ? (
                              <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-500">
                                {selectedOptionsText}
                              </p>
                            ) : null}
                          </div>

                          <div className="text-right">
                            <p className="text-sm font-black text-slate-900">
                              {formatCurrency(lineTotal, restaurant)}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-slate-500">
                              Qty {quantity}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-3">
                          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
                            <button
                              type="button"
                              onClick={() => decreaseQuantity(item.id)}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-l-xl text-lg font-black text-slate-800 transition-all duration-150 active:scale-95"
                            >
                              -
                            </button>
                            <span className="min-w-10 text-center text-sm font-black text-slate-900">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => increaseQuantity(item.id)}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-r-xl text-lg font-black text-slate-800 transition-all duration-150 active:scale-95"
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--color-primary)] transition-all duration-150 active:scale-95"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-200 pt-5">
                  {form.delivery_type === "delivery" ? (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-3 sm:px-3.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                        Your delivery
                      </p>
                      <p className="mt-1.5 text-xs font-bold text-slate-800">
                        {deliveryLocationContext.sourceLabel}
                      </p>
                      {deliveryLocationContext.sourceDetail ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                          {deliveryLocationContext.sourceDetail}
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
                            {formatCurrency(deliveryFee, restaurant)}
                          </span>
                        </div>
                        <p
                          className={`pt-0.5 text-xs font-semibold leading-snug ${
                            deliveryEligibilityPanel.tone === "error"
                              ? "text-rose-800"
                              : deliveryEligibilityPanel.tone === "warn"
                                ? "text-amber-800"
                                : deliveryEligibilityPanel.tone === "ok"
                                  ? "text-emerald-800"
                                  : "text-slate-600"
                          }`}
                          role="status"
                        >
                          {deliveryEligibilityPanel.text}
                        </p>
                        {showLocationFallbackZeroWarning ? (
                          <p className="pt-0.5 text-xs font-semibold leading-snug text-amber-800">
                            Delivery fee will be confirmed by the business.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(subtotal, restaurant)}
                    </span>
                  </div>

                  {vatConfig.enabled ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">
                        {vatConfig.included ? "VAT included" : vatConfig.label} ({vatConfig.percentage}%)
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(vatPreview.vatAmount, restaurant)}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                    <span className="text-base font-black text-slate-900">
                      Total
                    </span>
                    <span className="text-xl font-black text-slate-900">
                      {formatCurrency(total, restaurant)}
                    </span>
                  </div>
                </div>
              </div>

              {errors.submit ? (
                <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-4 text-sm font-semibold text-[var(--color-primary)] shadow-sm">
                  {errors.submit}
                </div>
              ) : null}

              {!canSubmitOrder ? (
                <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-4 text-sm font-semibold text-amber-700 shadow-sm">
                  {!hasCartItems
                    ? "Add items to your cart before continuing."
                    : "This restaurant is not available for ordering right now."}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleSubmit}
                title={deliveryBlockHint || undefined}
                disabled={
                  submitting ||
                  !canSubmitOrder ||
                  deliveryDistanceBlocked ||
                  deliveryZoneBlocked
                }
                className={`customer-btn w-full min-h-[3rem] text-sm font-black ${
                  submitting ||
                  !canSubmitOrder ||
                  deliveryDistanceBlocked ||
                  deliveryZoneBlocked
                    ? "cursor-not-allowed border-slate-300 bg-slate-300 text-white"
                    : "customer-btn--primary"
                }`}
              >
                {submitting
                  ? "Placing order..."
                  : hasCartItems
                  ? "Place order"
                  : "Cart is empty"}
              </button>
            </div>
          </div>
        </div>
      </div>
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
        setErrors((prev) => ({
          ...prev,
          delivery_location: "",
          customer_address: "",
          submit: "",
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

