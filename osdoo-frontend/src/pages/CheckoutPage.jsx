import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { useCart } from "../context/CartContext";
import VerifiedBadge from "../components/VerifiedBadge";
import { createCheckoutSession } from "../services/checkoutService";

function formatPrice(value) {
  return Number(value || 0).toFixed(2);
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
  const [loadingRestaurant, setLoadingRestaurant] = useState(true);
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

  useEffect(() => {
    async function loadRestaurant() {
      try {
        setLoadingRestaurant(true);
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
      } catch (error) {
        console.error("Failed to load restaurant in checkout:", error);
      } finally {
        setLoadingRestaurant(false);
      }
    }

    loadRestaurant();
  }, [slug]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setScheduleNow(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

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

    return Number(restaurant?.delivery_fee || 0);
  }, [form.delivery_type, restaurant]);

  const total = useMemo(() => {
    return Number(subtotal || 0) + Number(deliveryFee || 0);
  }, [subtotal, deliveryFee]);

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

    if (!form.customer_name.trim()) {
      nextErrors.customer_name = "Please enter your name.";
    }

    if (!form.customer_phone.trim()) {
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

    if (form.delivery_type === "delivery" && !form.customer_address.trim()) {
      nextErrors.customer_address = "Please enter your delivery address.";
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
      nextErrors.submit = `Minimum order is $${formatPrice(minimumOrder)}.`;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();

    if (!validate()) return;

    setSubmitting(true);

    try {
      const payload = {
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.trim(),
        customer_address:
          form.delivery_type === "delivery"
            ? form.customer_address.trim()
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

  if (loadingRestaurant) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-6xl animate-pulse space-y-4">
          <div className="h-14 rounded-2xl bg-white" />
          <div className="grid gap-6 lg:grid-cols-[1.1fr,0.9fr]">
            <div className="space-y-5">
              <div className="h-64 rounded-[28px] bg-white" />
              <div className="h-80 rounded-[28px] bg-white" />
            </div>
            <div className="h-[520px] rounded-[28px] bg-white" />
          </div>
        </div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-[32px] border border-red-100 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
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
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <div className="bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_45%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-6 text-white sm:px-7 sm:py-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-teal-200/90">
                  Secure checkout
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black sm:text-3xl">
                    {restaurant.name}
                  </h1>
                  {restaurant.is_verified ? <VerifiedBadge /> : null}
                </div>

                <p className="mt-2 max-w-2xl text-sm text-slate-200">
                  Complete your order details, choose your delivery preference,
                  and send everything to the restaurant in one polished flow.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 self-start sm:self-auto">
                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200">
                    Items
                  </p>
                  <p className="mt-1 text-lg font-black">{itemCount}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200">
                    Total
                  </p>
                  <p className="mt-1 text-lg font-black">
                    ${formatPrice(total)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 px-4 py-5 lg:grid-cols-[1.08fr,0.92fr] lg:px-6 lg:py-6">
            <div className="space-y-5">
              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-black text-slate-900">
                      Customer details
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Add the main details the restaurant needs to fulfill the
                      order.
                    </p>
                  </div>

                  <Link
                    to={`/menu/${slug}`}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 px-4 py-2 text-xs font-black uppercase tracking-[0.2em] text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    Back to menu
                  </Link>
                </div>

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
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        errors.customer_name
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
                      }`}
                    />
                    {errors.customer_name && (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {errors.customer_name}
                      </p>
                    )}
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
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        errors.customer_phone
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
                      }`}
                    />
                    {errors.customer_phone && (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {errors.customer_phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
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
                        className={`rounded-[24px] border px-4 py-4 text-left transition ${
                          active
                            ? "border-teal-500 bg-teal-50 shadow-[0_16px_35px_rgba(20,184,166,0.10)]"
                            : "border-slate-200 bg-slate-50 hover:bg-white"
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
                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-bold text-slate-800">
                      Delivery address
                    </label>
                    <textarea
                      value={form.customer_address}
                      onChange={(e) =>
                        updateField("customer_address", e.target.value)
                      }
                      placeholder="Street, building, floor, area..."
                      rows={4}
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        errors.customer_address
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
                      }`}
                    />
                    {errors.customer_address && (
                      <p className="mt-2 text-xs font-semibold text-red-500">
                        {errors.customer_address}
                      </p>
                    )}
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
                      className={`w-full rounded-2xl border bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-4 ${
                        errors.table_number
                          ? "border-red-300 focus:ring-red-100"
                          : "border-slate-200 focus:border-teal-500 focus:ring-teal-100"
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

              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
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
                        className={`rounded-[24px] border px-4 py-4 text-left transition ${
                          active
                            ? "border-[#F97360] bg-orange-50 shadow-[0_16px_35px_rgba(249,115,96,0.10)]"
                            : "border-slate-200 bg-slate-50 hover:bg-white"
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
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-black text-slate-900">
                      Order summary
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Review your items before placing the order.
                    </p>
                  </div>

                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
                    {itemCount} item{itemCount > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-3">
                  {cart.map((item, index) => {
                    const quantity = Number(item.quantity || 1);
                    const price = Number(item.price || 0);
                    const lineTotal = quantity * price;

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-black text-slate-900">
                              {item.name || item.item_name || "Item"}
                            </h4>

                            {Array.isArray(item.selected_options) &&
                            item.selected_options.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {item.selected_options.map((option, optionIndex) => (
                                  <span
                                    key={`${option.id || option.name}-${optionIndex}`}
                                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                                  >
                                    {option.name}{" "}
                                    {Number(option.price || 0) > 0
                                      ? `+ $${formatPrice(option.price)}`
                                      : ""}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>

                          <div className="text-right">
                            <p className="text-sm font-black text-slate-900">
                              ${formatPrice(lineTotal)}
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
                            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black uppercase tracking-[0.14em] text-red-600 transition-all duration-150 active:scale-95"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-200 pt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-bold text-slate-900">
                      ${formatPrice(subtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Delivery fee</span>
                    <span className="font-bold text-slate-900">
                      ${formatPrice(deliveryFee)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                    <span className="text-base font-black text-slate-900">
                      Total
                    </span>
                    <span className="text-xl font-black text-slate-900">
                      ${formatPrice(total)}
                    </span>
                  </div>
                </div>
              </div>

              {errors.submit ? (
                <div className="rounded-[24px] border border-red-100 bg-red-50 px-4 py-4 text-sm font-semibold text-red-600">
                  {errors.submit}
                </div>
              ) : null}

              {!canSubmitOrder ? (
                <div className="rounded-[24px] border border-amber-100 bg-amber-50 px-4 py-4 text-sm font-semibold text-amber-700">
                  {!hasCartItems
                    ? "Add items to your cart before continuing."
                    : "This restaurant is not available for ordering right now."}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !canSubmitOrder}
                className={`w-full rounded-full px-6 py-4 text-sm font-black uppercase tracking-[0.24em] text-white transition ${
                  submitting || !canSubmitOrder
                    ? "cursor-not-allowed bg-slate-300"
                    : "bg-slate-900 hover:opacity-90"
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
  );
}
