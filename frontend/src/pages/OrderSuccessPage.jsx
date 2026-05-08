import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { usePageInitialFetch } from "../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../components/PageLoadState";
import {
  getPaymentStatus,
  submitPaymentProof,
} from "../services/paymentService";
import { getPublicMenu } from "../services/publicMenuService";
import { useCart } from "../context/CartContext";
import {
  formatMoney as formatCurrency,
  getPrimaryCurrencyCode,
} from "../utils/currency";
import {
  formatOrderDeliveryAddress,
  formatOrderDeliveryNote,
  formatOrderReceiverSummary,
} from "../utils/orderDeliveryAddress";

function formatMoney(value, currencyOrSettings) {
  const currency =
    typeof currencyOrSettings === "string"
      ? currencyOrSettings
      : getPrimaryCurrencyCode(currencyOrSettings);
  return formatCurrency(Number(value || 0), currency);
}

function normalizeStatus(value) {
  return String(value || "").toLowerCase().trim();
}

function hasPaymentTransaction(payment) {
  const id = payment?.transaction_id;
  return id !== null && id !== undefined && String(id).trim() !== "";
}

function isSuccessfulPaymentStatus(value) {
  return ["paid", "verified", "completed"].includes(normalizeStatus(value));
}

function isTerminalPaymentStatus(value) {
  return [
    "paid",
    "verified",
    "completed",
    "failed",
    "rejected",
    "cancelled",
    "canceled",
  ].includes(normalizeStatus(value));
}

function getEffectiveReturnPaymentStatus(data) {
  const payment = data?.payment || null;
  const paymentStatus = normalizeStatus(payment?.status);
  const rawPaymentStatus = normalizeStatus(
    payment?.raw_status || data?.transaction_status
  );
  const orderPaymentStatus = normalizeStatus(
    data?.payment_status || data?.order?.payment_status
  );

  if (hasPaymentTransaction(payment)) {
    return paymentStatus || rawPaymentStatus || orderPaymentStatus || "";
  }

  return rawPaymentStatus || orderPaymentStatus || "";
}

function contactNounForMode(kind) {
  if (kind === "grocery") return "store";
  if (kind === "shop") return "shop";
  return "restaurant";
}

function getCardPaymentInfo(status, loading, businessKind = "restaurant") {
  const value = normalizeStatus(status);
  const place = contactNounForMode(businessKind);

  if (loading) {
    return {
      panelClass: "border-slate-200 bg-white",
      eyebrowClass: "text-slate-500",
      title: "Checking payment status",
      message: "We are confirming the latest card payment result.",
    };
  }

  if (isSuccessfulPaymentStatus(value)) {
    return {
      panelClass: "border-green-200 bg-green-50",
      eyebrowClass: "text-green-700",
      title: "Payment confirmed",
      message: "Your card payment has been confirmed automatically.",
    };
  }

  if (value === "pending") {
    return {
      panelClass: "border-amber-200 bg-amber-50",
      eyebrowClass: "text-amber-700",
      title: "Payment is being processed",
      message:
        "Your order was received, and the payment status is still being processed.",
    };
  }

  if (["failed", "rejected"].includes(value)) {
    return {
      panelClass: "border-red-200 bg-red-50",
      eyebrowClass: "text-red-700",
      title: "Payment failed",
      message: `Payment failed. You can track your order or contact the ${place} for the next step.`,
    };
  }

  return {
    panelClass: "border-slate-200 bg-white",
    eyebrowClass: "text-slate-500",
    title: "Payment status unavailable",
    message: "Payment status is not available yet. Use tracking for the latest update.",
  };
}

function resolveCheckoutTruthStatus({
  isCard,
  isWhishMoney,
  cardPaymentStatus,
  resolvedPayment,
  resolvedOrder,
  stateOrder,
}) {
  const orderStatus = normalizeStatus(resolvedOrder?.status || stateOrder?.status);
  if (["cancelled", "canceled"].includes(orderStatus)) {
    return "cancelled";
  }

  const paymentStatus = normalizeStatus(
    cardPaymentStatus ||
      resolvedPayment?.status ||
      resolvedOrder?.payment_status ||
      stateOrder?.payment_status
  );

  if (isCard || isWhishMoney) {
    if (isSuccessfulPaymentStatus(paymentStatus)) return "confirmed";
    if (paymentStatus === "pending") return "pending";
    if (paymentStatus === "failed" || paymentStatus === "rejected") return "failed";
    if (paymentStatus === "cancelled" || paymentStatus === "canceled") return "cancelled";
    return "pending";
  }

  return "confirmed";
}

function normalizePhoneForWhatsApp(phone) {
  const raw = String(phone || "").replace(/[^\d+]/g, "");
  if (!raw) return "";

  if (raw.startsWith("+")) {
    return raw.replace(/\+/g, "");
  }

  if (raw.startsWith("00")) {
    return raw.slice(2);
  }

  if (raw.startsWith("0")) {
    return `961${raw.slice(1)}`;
  }

  return raw;
}

/**
 * Maps backend `business_mode` / `type` to UI buckets. Defaults to restaurant.
 */
function resolveBusinessKind(order, menuRestaurantSnapshot) {
  const rawOrder = String(
    order?.business_mode || order?.type || ""
  ).toLowerCase();
  if (rawOrder === "grocery") return "grocery";
  if (rawOrder === "shop" || rawOrder === "store") return "shop";
  if (
    rawOrder === "food" ||
    rawOrder === "restaurant" ||
    rawOrder === "hybrid"
  ) {
    return "restaurant";
  }

  const rawMenu = String(menuRestaurantSnapshot?.business_mode || "").toLowerCase();
  if (rawMenu === "grocery") return "grocery";
  if (rawMenu === "store") return "shop";
  if (rawMenu === "food" || rawMenu === "restaurant" || rawMenu === "hybrid") {
    return "restaurant";
  }

  return "restaurant";
}

function whatsAppButtonLabel(kind) {
  if (kind === "grocery") return "WhatsApp Store";
  if (kind === "shop") return "WhatsApp Shop";
  return "WhatsApp Restaurant";
}

/** Alias for JSX — avoids ReferenceError if `whatsappButtonLabel` is used without matching casing. */
const whatsappButtonLabel = whatsAppButtonLabel;

/** Main hero title — conversion-focused by business type */
function fulfillmentHeadline(kind) {
  if (kind === "grocery") return "Your groceries are being packed";
  if (kind === "shop") return "Your order has been confirmed";
  return "Your order is being prepared";
}

function successSubtitle(kind, businessName) {
  const name = businessName || "the team";
  if (kind === "grocery") {
    return `${name} will follow up on delivery or pickup.`;
  }
  if (kind === "shop") {
    return `Thank you — ${name} has received your order.`;
  }
  return `Thanks for ordering from ${name}.`;
}

const STATUS_SYNC_INTERVAL_MS = 15000;
const PAYMENT_STATUS_SYNC_INTERVALS_MS = [7000, 12000, 20000];

const ORDER_PROGRESS_STEPS = [
  { key: "pending", label: "Pending" },
  { key: "preparing", label: "Preparing" },
  { key: "out", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
];

function isTerminalOrderStatusForSync(order) {
  const s = normalizeStatus(order?.status);
  const n = normalizeStatus(order?.normalized_status);
  if (["delivered", "completed", "cancelled", "canceled", "refunded"].includes(s)) {
    return true;
  }
  if (["delivered", "completed", "cancelled", "canceled", "refunded"].includes(n)) {
    return true;
  }
  return false;
}

/**
 * Maps order.status (and optional normalized key) to active step index 0–3.
 * Used when `normalized_status` is missing (e.g. state-only before fetch).
 */
function resolveOrderProgressIndex(statusRaw, normalizedKey) {
  const s = normalizeStatus(statusRaw);
  const n = normalizeStatus(normalizedKey);
  const pick = s || n;

  if (["delivered", "completed", "closed"].includes(pick)) {
    return 3;
  }
  if (
    pick.includes("out_for") ||
    pick.includes("out for") ||
    ["shipped", "dispatched", "on_the_way"].includes(pick)
  ) {
    return 2;
  }
  if (
    pick.includes("prepar") ||
    pick.includes("cooking") ||
    ["ready", "in_progress"].includes(pick)
  ) {
    return 1;
  }

  return 0;
}

/**
 * Prefers API `normalized_status` (checkout return-status) for the 4-step UI.
 */
function resolveProgressStepIndex(order) {
  if (!order) return 0;

  const key = normalizeStatus(order.normalized_status || "");
  if (key === "cancelled" || key === "canceled") return 0;
  if (key === "delivered" || key === "completed") return 3;
  if (key === "out_for_delivery") return 2;
  if (key === "preparing" || key === "ready") return 1;
  if (key === "pending" || key === "confirmed") return 0;

  return resolveOrderProgressIndex(order.status, order.normalized_status);
}

function pickUpsellItems(items, limit = 5) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const available = items.filter((i) => i && (i.is_available ?? true));
  const source = available.length ? available : items;
  return source.slice(0, limit);
}

function buildWhatsAppLink(phone, orderNumber, businessName, businessKind) {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return null;

  const label =
    businessKind === "grocery"
      ? "store"
      : businessKind === "shop"
        ? "shop"
        : "restaurant";

  const text = `Hello ${businessName || "there"}, I placed an order${
    orderNumber ? ` #${orderNumber}` : ""
  } with your ${label} and would like to follow up.`;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function ReviewSection({ orderId, orderNumber, restaurantId }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!rating || (!orderId && !orderNumber)) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        rating,
        comment: comment.trim() || null,
      };

      if (orderId != null && orderId !== "") {
        payload.order_id = orderId;
      } else if (orderNumber) {
        payload.order_number = orderNumber;
      }

      if (restaurantId != null && restaurantId !== "") {
        payload.restaurant_id = restaurantId;
      }

      const res = await api.post(`/reviews`, payload);
      if (res?.data?.success) {
        setDone(true);
      }
    } catch (err) {
      const data = err?.response?.data;
      if (data?.already_reviewed) {
        setDone(true);
        return;
      }
      setError(
        data?.message === "Reviews are not enabled."
          ? "Failed to submit. Please try again."
          : data?.message || "Failed to submit. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
        <p className="text-lg font-black text-emerald-700">
          Thank you for your review!
        </p>
        <p className="mt-2 text-sm text-emerald-600">
          Your feedback has been submitted.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="text-lg font-black text-slate-900">Rate your experience</h3>
      <p className="mt-1 text-sm text-slate-500">How was your order?</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              onClick={() => setRating(star)}
              className="text-3xl leading-none focus:outline-none"
              aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
            >
              <span
                className={
                  star <= (hovered || rating)
                    ? "text-amber-400"
                    : "text-slate-200"
                }
              >
                ★
              </span>
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Leave a comment (optional)"
          maxLength={1000}
          className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20"
        />

        {error ? (
          <p className="text-sm font-semibold text-red-600">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={!rating || submitting || (!orderId && !orderNumber)}
          className="inline-flex w-full items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting..." : "Submit review"}
        </button>
      </form>
    </div>
  );
}

export default function OrderSuccessPage() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { addToCart, clearCart } = useCart();

  const state = location.state || {};
  const query = new URLSearchParams(location.search);

  const queryOrderId =
    query.get("order_number") || query.get("order_id") || query.get("order");

  const stateOrder = state.order || null;
  const statePaymentInstructions = state.paymentInstructions || null;
  const stateRestaurantName =
    state.restaurantName ||
    stateOrder?.restaurant_name ||
    query.get("restaurant") ||
    "Restaurant";

  const [resolvedOrder, setResolvedOrder] = useState(stateOrder);
  const [resolvedCustomer, setResolvedCustomer] = useState(null);
  const [resolvedRestaurant, setResolvedRestaurant] = useState(null);
  const [resolvedPayment, setResolvedPayment] = useState(null);
  const [resolvedPaymentInstructions, setResolvedPaymentInstructions] =
    useState(statePaymentInstructions);
  const [resolvedDiagnostics, setResolvedDiagnostics] = useState(null);

  const [reference, setReference] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [proofImage, setProofImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [cardPaymentStatus, setCardPaymentStatus] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);

  /** Public menu snapshot — existing GET /public/menu/:slug (business_mode only). */
  const [menuSnapshot, setMenuSnapshot] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoaded, setMenuLoaded] = useState(false);

  const venueSlug = slug || resolvedRestaurant?.slug || null;

  const orderNumber =
    state.orderNumber ||
    resolvedOrder?.order_number ||
    stateOrder?.order_number ||
    queryOrderId ||
    null;
  const orderAccessToken =
    resolvedOrder?.order_access_token || stateOrder?.order_access_token || null;

  const hasSeededOrder = Boolean(stateOrder);
  const {
    ready: returnStatusReady,
    loading: returnStatusLoading,
    error: returnStatusError,
    refreshError: returnStatusRefreshError,
    run: runReturnStatusFetch,
  } = usePageInitialFetch({
    initialSuccess: Boolean(!orderNumber || hasSeededOrder),
  });

  const restaurantName =
    resolvedRestaurant?.name ||
    stateRestaurantName ||
    resolvedOrder?.restaurant_name ||
    "Restaurant";

  const paymentInstructions =
    resolvedPaymentInstructions || statePaymentInstructions || null;

  const businessKind = useMemo(
    () => resolveBusinessKind(resolvedOrder || stateOrder, menuSnapshot),
    [resolvedOrder, stateOrder, menuSnapshot]
  );

  const isWhishMoney = useMemo(() => {
    return (
      resolvedOrder?.payment_method === "whish_money" ||
      stateOrder?.payment_method === "whish_money"
    );
  }, [resolvedOrder, stateOrder]);

  const isCard = useMemo(() => {
    return (
      resolvedOrder?.payment_method === "card" ||
      stateOrder?.payment_method === "card" ||
      (!resolvedOrder && !stateOrder && !!queryOrderId)
    );
  }, [resolvedOrder, stateOrder, queryOrderId]);

  const effectiveTotal = useMemo(() => {
    return resolvedOrder?.total ?? stateOrder?.total ?? 0;
  }, [resolvedOrder, stateOrder]);
  const effectiveSubtotal = useMemo(
    () => resolvedOrder?.subtotal ?? stateOrder?.subtotal ?? 0,
    [resolvedOrder, stateOrder]
  );
  const effectiveDeliveryFee = useMemo(
    () => resolvedOrder?.delivery_fee ?? stateOrder?.delivery_fee ?? 0,
    [resolvedOrder, stateOrder]
  );
  const effectiveVatEnabled = useMemo(
    () => Boolean(resolvedOrder?.vat_enabled ?? stateOrder?.vat_enabled),
    [resolvedOrder, stateOrder]
  );
  const effectiveVatLabel = useMemo(
    () => String(resolvedOrder?.vat_label || stateOrder?.vat_label || "VAT"),
    [resolvedOrder, stateOrder]
  );
  const effectiveVatPercentage = useMemo(
    () => Number(resolvedOrder?.vat_percentage ?? stateOrder?.vat_percentage ?? 0),
    [resolvedOrder, stateOrder]
  );
  const effectiveVatAmount = useMemo(
    () => Number(resolvedOrder?.vat_amount ?? stateOrder?.vat_amount ?? 0),
    [resolvedOrder, stateOrder]
  );
  const effectiveVatIncluded = useMemo(
    () => Boolean(resolvedOrder?.vat_included_in_prices ?? stateOrder?.vat_included_in_prices),
    [resolvedOrder, stateOrder]
  );
  const deliveryAddressSummary = useMemo(
    () => formatOrderDeliveryAddress(resolvedOrder || stateOrder),
    [resolvedOrder, stateOrder]
  );
  const receiverSummary = useMemo(
    () => formatOrderReceiverSummary(resolvedOrder || stateOrder),
    [resolvedOrder, stateOrder]
  );
  const deliveryNote = useMemo(
    () => formatOrderDeliveryNote(resolvedOrder || stateOrder),
    [resolvedOrder, stateOrder]
  );

  const effectiveCurrency = useMemo(() => {
    return (
      resolvedOrder?.currency ||
      resolvedPayment?.currency ||
      stateOrder?.currency ||
      getPrimaryCurrencyCode(resolvedRestaurant)
    );
  }, [resolvedOrder, resolvedPayment, stateOrder, resolvedRestaurant]);

  const effectivePaymentMethod = useMemo(() => {
    return (
      resolvedOrder?.payment_method ||
      stateOrder?.payment_method ||
      (isCard ? "card" : "--")
    );
  }, [resolvedOrder, stateOrder, isCard]);

  const whatsappLink = useMemo(() => {
    const phone =
      resolvedRestaurant?.whatsapp ||
      resolvedRestaurant?.phone ||
      paymentInstructions?.phone ||
      null;

    return buildWhatsAppLink(
      phone,
      orderNumber,
      restaurantName,
      businessKind
    );
  }, [
    resolvedRestaurant,
    paymentInstructions,
    orderNumber,
    restaurantName,
    businessKind,
  ]);

  const cardPaymentInfo = useMemo(
    () => getCardPaymentInfo(cardPaymentStatus, statusLoading, businessKind),
    [cardPaymentStatus, statusLoading, businessKind]
  );

  const checkoutTruthStatus = useMemo(
    () =>
      resolveCheckoutTruthStatus({
        isCard,
        isWhishMoney,
        cardPaymentStatus,
        resolvedPayment,
        resolvedOrder,
        stateOrder,
      }),
    [
      isCard,
      isWhishMoney,
      cardPaymentStatus,
      resolvedPayment,
      resolvedOrder,
      stateOrder,
    ]
  );

  const paymentStatusHeading = useMemo(() => {
    if (checkoutTruthStatus === "confirmed") return "Order Confirmed";
    if (checkoutTruthStatus === "pending") return "Payment Processing";
    if (checkoutTruthStatus === "failed") return "Payment Failed";
    if (checkoutTruthStatus === "cancelled") return "Order Cancelled";
    return "Order Update";
  }, [checkoutTruthStatus]);

  const heroTitle = useMemo(() => {
    if (checkoutTruthStatus === "failed") return "Payment was not completed";
    if (checkoutTruthStatus === "pending") return "We are still processing your payment";
    if (checkoutTruthStatus === "cancelled") return "This order is currently cancelled";
    return fulfillmentHeadline(businessKind);
  }, [checkoutTruthStatus, businessKind]);

  const heroSubtitle = useMemo(() => {
    const place = contactNounForMode(businessKind);
    if (checkoutTruthStatus === "failed") {
      return `Please retry from tracking or contact the ${place} for support.`;
    }
    if (checkoutTruthStatus === "pending") {
      return `Your order was received. Payment confirmation is still pending.`;
    }
    if (checkoutTruthStatus === "cancelled") {
      return `This order is marked as cancelled. Contact the ${place} if you need help.`;
    }
    return successSubtitle(businessKind, restaurantName);
  }, [checkoutTruthStatus, businessKind, restaurantName]);

  const progressIndex = useMemo(() => {
    return resolveProgressStepIndex(resolvedOrder || stateOrder);
  }, [resolvedOrder, stateOrder]);
  const progressStatus = useMemo(
    () =>
      normalizeStatus(
        (resolvedOrder || stateOrder)?.normalized_status ||
          (resolvedOrder || stateOrder)?.status
      ),
    [resolvedOrder, stateOrder]
  );
  const progressTerminalSuccess = ["delivered", "completed"].includes(progressStatus);
  const progressFailure = [
    "cancelled",
    "canceled",
    "failed",
    "rejected",
  ].includes(progressStatus);

  const upsellRows = useMemo(() => {
    return pickUpsellItems(menuItems, 5);
  }, [menuItems]);

  useEffect(() => {
    if (!venueSlug) return;
    let cancelled = false;

    async function loadMenu() {
      try {
        const data = await getPublicMenu(venueSlug);
        if (cancelled) return;
        if (data?.restaurant) setMenuSnapshot(data.restaurant);
        if (Array.isArray(data?.items)) setMenuItems(data.items);
      } catch (err) {
        console.warn("Order success: public menu load failed:", err);
      } finally {
        if (!cancelled) {
          setMenuLoaded(true);
        }
      }
    }

    loadMenu();
    return () => {
      cancelled = true;
    };
  }, [venueSlug]);

  function handleUpsellAdd(item) {
    if (!item) return;
    addToCart({ ...item, restaurant_slug: venueSlug || item.restaurant_slug });
  }

  function handleOrderAgain() {
    if (!venueSlug) return;
    clearCart();
    if (businessKind === "grocery" || businessKind === "shop") {
      navigate(`/shop/${venueSlug}`);
    } else {
      navigate(`/menu/${venueSlug}`);
    }
  }

  const venueBrowsePath = useMemo(() => {
    if (!venueSlug) return "/";
    if (businessKind === "grocery" || businessKind === "shop") {
      return `/shop/${venueSlug}`;
    }
    return `/menu/${venueSlug}`;
  }, [businessKind, venueSlug]);

  const loadReturnStatusBody = useCallback(async () => {
    if (!orderNumber) {
      return null;
    }
    setStatusLoading(true);
    try {
      const data = await getPaymentStatus(orderNumber);

      if (data?.order) {
        setResolvedOrder(data.order);
      }

      if (data?.customer) {
        setResolvedCustomer(data.customer);
      }

      if (data?.restaurant) {
        setResolvedRestaurant(data.restaurant);
      }

      if (data?.payment) {
        setResolvedPayment(data.payment);
      }

      if (data?.payment_instructions || data?.payment?.instructions) {
        setResolvedPaymentInstructions(
          data.payment_instructions || data.payment.instructions
        );
      }

      if (data?.diagnostics) {
        setResolvedDiagnostics(data.diagnostics);
      }

      setCardPaymentStatus(getEffectiveReturnPaymentStatus(data));
      return data;
    } finally {
      setStatusLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (!orderNumber) {
      return;
    }

    void runReturnStatusFetch(loadReturnStatusBody, {
      silent: Boolean(hasSeededOrder),
      fallbackMessage: "Unable to load order status.",
    });
  }, [orderNumber, hasSeededOrder, runReturnStatusFetch, loadReturnStatusBody]);

  useEffect(() => {
    if (!orderNumber || !isCard) {
      return undefined;
    }

    let cancelled = false;
    let timeoutId = null;
    let attempt = 0;

    const scheduleNext = () => {
      if (cancelled) {
        return;
      }
      const delay =
        PAYMENT_STATUS_SYNC_INTERVALS_MS[
          Math.min(attempt, PAYMENT_STATUS_SYNC_INTERVALS_MS.length - 1)
        ];
      timeoutId = window.setTimeout(() => {
        void syncPaymentStatus();
      }, delay);
    };

    const syncPaymentStatus = async () => {
      if (cancelled) {
        return;
      }

      try {
        const data = await loadReturnStatusBody();
        if (cancelled) {
          return;
        }

        const latestStatus =
          getEffectiveReturnPaymentStatus(data) ||
          cardPaymentStatus ||
          resolvedPayment?.status ||
          resolvedOrder?.payment_status ||
          stateOrder?.payment_status;

        if (isTerminalPaymentStatus(latestStatus)) {
          return;
        }
      } catch (error) {
        console.warn("Order success: payment status sync failed:", error);
      }

      attempt += 1;
      scheduleNext();
    };

    const currentStatus =
      cardPaymentStatus ||
      resolvedPayment?.status ||
      resolvedOrder?.payment_status ||
      stateOrder?.payment_status;

    if (isTerminalPaymentStatus(currentStatus)) {
      return undefined;
    }

    void syncPaymentStatus();

    return () => {
      cancelled = true;
      if (timeoutId != null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [
    orderNumber,
    isCard,
    cardPaymentStatus,
    resolvedPayment?.status,
    resolvedOrder?.payment_status,
    stateOrder?.payment_status,
    loadReturnStatusBody,
  ]);

  // Same public track endpoint as TrackOrderPage — lightweight poll; stops when status is terminal.
  useEffect(() => {
    if (!orderNumber) {
      return undefined;
    }

    let cancelled = false;
    let intervalId = null;

    async function syncFromTrack() {
      if (cancelled) {
        return null;
      }
      try {
        const res = await api.get(
          `/public/orders/track/${encodeURIComponent(String(orderNumber))}`
        );
        const o = res?.data?.order;
        if (!o || cancelled) {
          return null;
        }

        setResolvedOrder((prev) => {
          if (!prev) {
            return o;
          }
          return {
            ...prev,
            status: o.status ?? prev.status,
            normalized_status: o.normalized_status ?? prev.normalized_status,
            status_label: o.status_label ?? prev.status_label,
            status_progress: o.status_progress ?? prev.status_progress,
          };
        });

        if (isTerminalOrderStatusForSync(o) && intervalId != null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
        return o;
      } catch (err) {
        console.warn("Order success: status sync failed:", err);
        return null;
      }
    }

    void (async () => {
      const first = await syncFromTrack();
      if (cancelled) {
        return;
      }
      if (first && isTerminalOrderStatusForSync(first)) {
        return;
      }
      intervalId = window.setInterval(() => {
        void syncFromTrack();
      }, STATUS_SYNC_INTERVAL_MS);
    })();

    return () => {
      cancelled = true;
      if (intervalId != null) {
        window.clearInterval(intervalId);
      }
    };
  }, [orderNumber]);

  async function handleSubmitProof(e) {
    e.preventDefault();

    if (!orderNumber) {
      setError("Order number is missing.");
      return;
    }

    if (!orderAccessToken) {
      setError("Payment proof access for this order could not be verified.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccessMessage("");

      const formData = new FormData();
      formData.append("reference", reference);
      formData.append("proof_note", proofNote);

      if (proofImage) {
        formData.append("proof_image", proofImage);
      }

      formData.append("order_access_token", orderAccessToken);

      const data = await submitPaymentProof(orderNumber, formData);

      setSuccessMessage(
        data?.message || "Payment proof submitted successfully."
      );
      setReference("");
      setProofNote("");
      setProofImage(null);
    } catch (err) {
      console.error("Failed to submit proof:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to submit payment proof."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (orderNumber && returnStatusLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <PageLoadingPanel
            title="Order confirmed"
            message="Loading order details…"
          />
        </div>
      </div>
    );
  }

  if (orderNumber && !returnStatusReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <PageErrorPanel
            title="Unable to load order"
            message={returnStatusError}
            onRetry={() =>
              void runReturnStatusFetch(loadReturnStatusBody, {
                silent: false,
                fallbackMessage: "Unable to load order status.",
              })
            }
            retryLabel="Try again"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageRefreshErrorBanner message={returnStatusRefreshError} />

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-6 py-8 text-white">
            <p className="text-xs font-black uppercase tracking-[0.28em] text-red-200/90">
              {paymentStatusHeading}
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight">
              {heroTitle}
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              {heroSubtitle}
            </p>
          </div>

          <div className="space-y-6 px-6 py-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Order Number
                </div>
                <div className="mt-1 text-lg font-black text-slate-900">
                  {orderNumber || "--"}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Payment Method
                </div>
                <div className="mt-1 text-lg font-black capitalize text-slate-900">
                  {effectivePaymentMethod}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Total
                </div>
                <div className="mt-1 text-lg font-black text-slate-900">
                  {formatMoney(effectiveTotal, effectiveCurrency)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                  Order status
                </p>
                {(resolvedOrder || stateOrder)?.status_label ? (
                  <p className="text-xs font-bold text-slate-600">
                    {(resolvedOrder || stateOrder).status_label}
                  </p>
                ) : null}
              </div>
              <div className="mt-5 flex items-start gap-1 sm:gap-2">
                {ORDER_PROGRESS_STEPS.map((step, idx) => {
                  const done = progressTerminalSuccess
                    ? idx <= progressIndex
                    : idx < progressIndex;
                  const active = !progressTerminalSuccess && idx === progressIndex;
                  const failedActive = progressFailure && active;
                  return (
                    <div
                      key={step.key}
                      className="flex min-w-0 flex-1 flex-col items-center"
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black sm:h-9 sm:w-9 sm:text-xs ${
                          done
                            ? "bg-emerald-500 text-white"
                            : failedActive
                              ? "bg-[var(--color-primary)] text-white shadow-[0_8px_24px_rgba(239,68,68,0.35)]"
                              : active
                                ? "bg-sky-600 text-white shadow-[0_8px_24px_rgba(2,132,199,0.30)]"
                                : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {done ? "✓" : idx + 1}
                      </div>
                      <p className="mt-2 text-center text-[9px] font-bold leading-tight text-slate-600 sm:text-[11px]">
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                Payment summary
              </p>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(effectiveSubtotal, effectiveCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Delivery fee</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(effectiveDeliveryFee, effectiveCurrency)}
                  </span>
                </div>
                {effectiveVatEnabled ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      {effectiveVatIncluded ? "VAT included" : effectiveVatLabel} ({effectiveVatPercentage}%)
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatMoney(effectiveVatAmount, effectiveCurrency)}
                    </span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                  <span className="font-black text-slate-900">Total</span>
                  <span className="font-black text-slate-900">
                    {formatMoney(effectiveTotal, effectiveCurrency)}
                  </span>
                </div>
              </div>
            </div>

            {deliveryAddressSummary || receiverSummary || deliveryNote ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Delivery details
                </p>
                {deliveryAddressSummary ? (
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {deliveryAddressSummary}
                  </p>
                ) : null}
                {receiverSummary ? (
                  <p className="mt-1 text-sm text-slate-700">{receiverSummary}</p>
                ) : null}
                {deliveryNote ? (
                  <p className="mt-1 text-sm text-slate-600">Note: {deliveryNote}</p>
                ) : null}
              </div>
            ) : null}

            {isWhishMoney ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr,1.1fr]">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-[var(--color-primary)]">
                    Payment Instructions
                  </p>
                  <h2 className="mt-2 text-xl font-black text-slate-900">
                    Complete your payment
                  </h2>

                  <div className="mt-5 space-y-3 text-sm text-slate-600">
                    <div>
                      <span className="font-black text-slate-900">Method:</span>{" "}
                      {paymentInstructions?.name || effectivePaymentMethod || "--"}
                    </div>
                    <div>
                      <span className="font-black text-slate-900">Phone:</span>{" "}
                      {paymentInstructions?.phone || resolvedRestaurant?.phone || "--"}
                    </div>
                    <div>
                      <span className="font-black text-slate-900">Account Name:</span>{" "}
                      {paymentInstructions?.account_name || "--"}
                    </div>
                    <div>
                      <span className="font-black text-slate-900">Account Number:</span>{" "}
                      {paymentInstructions?.account_number || "--"}
                    </div>
                    <div>
                      <span className="font-black text-slate-900">Reference:</span>{" "}
                      {orderNumber || "--"}
                    </div>
                  </div>

                  <div className="mt-5 rounded-[22px] border border-red-200 bg-red-50 px-4 py-4 text-sm font-semibold text-red-800">
                    {paymentInstructions?.instructions ||
                      "Please complete the payment using the provided payment details, then upload your proof below for review."}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                    Upload Proof
                  </p>
                  <h2 className="mt-2 text-xl font-black text-slate-900">
                    Submit payment confirmation
                  </h2>

                  <form onSubmit={handleSubmitProof} className="mt-5 space-y-4">
                    <div>
                      <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                        Payment Reference
                      </label>
                      <input
                        type="text"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="Transaction / transfer reference"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                        Note
                      </label>
                      <textarea
                        rows={4}
                        value={proofNote}
                        onChange={(e) => setProofNote(e.target.value)}
                        placeholder="Optional note about the payment"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                        Proof Image
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setProofImage(e.target.files?.[0] || null)}
                        className="block w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900"
                      />
                    </div>

                    {error ? (
                      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                      </div>
                    ) : null}

                    {successMessage ? (
                      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                        {successMessage}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`w-full rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                        submitting
                          ? "cursor-not-allowed bg-slate-300"
                          : "bg-[var(--color-primary)] hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                      }`}
                    >
                      {submitting ? "Submitting..." : "Submit Payment Proof"}
                    </button>
                  </form>
                </div>
              </div>
            ) : isCard ? (
              <div className={`rounded-2xl border p-5 ${cardPaymentInfo.panelClass}`}>
                <div className={`text-sm font-black uppercase tracking-[0.18em] ${cardPaymentInfo.eyebrowClass}`}>
                  Card Payment
                </div>
                <h2 className="mt-2 text-xl font-black text-slate-900">
                  {cardPaymentInfo.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {cardPaymentInfo.message}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                      Payment Status
                    </div>
                    <div className="mt-2 text-sm font-bold capitalize text-slate-900">
                      {statusLoading
                        ? "Checking payment status..."
                        : cardPaymentStatus || "--"}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                      Payment Reference
                    </div>
                    <div className="mt-2 break-all text-sm font-bold text-slate-900">
                      {resolvedPayment?.reference || "--"}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="rounded-[22px] border border-green-200 bg-green-50 px-4 py-4 text-sm font-semibold text-green-700">
                  {businessKind === "grocery"
                    ? "Your order was placed successfully. No payment proof is required — the store will confirm your order."
                    : "Your order was placed successfully. No payment proof is required for this payment method."}
                </div>
              </div>
            )}

            {checkoutTruthStatus === "confirmed" && (resolvedOrder?.id || stateOrder?.id || orderNumber) ? (
              <ReviewSection
                orderId={resolvedOrder?.id || stateOrder?.id || ""}
                orderNumber={orderNumber}
                restaurantId={resolvedOrder?.restaurant_id || stateOrder?.restaurant_id || ""}
              />
            ) : null}

            {checkoutTruthStatus === "confirmed" && upsellRows.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
                <h3 className="text-sm font-black text-slate-900">
                  Add something before it ships
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Quick add — your cart updates instantly.
                </p>
                <ul className="mt-4 space-y-3">
                  {upsellRows.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-600">
                          {formatMoney(item.price, effectiveCurrency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUpsellAdd(item)}
                        className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-95"
                      >
                        Add
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {checkoutTruthStatus === "confirmed" &&
            menuLoaded &&
            upsellRows.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-600 shadow-sm">
                No additional recommendations are available right now.
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={handleOrderAgain}
                disabled={!venueSlug}
                className={`inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold text-white transition ${
                  !venueSlug
                    ? "cursor-not-allowed bg-slate-300"
                    : "bg-[var(--color-primary)] shadow-[0_12px_32px_rgba(239,68,68,0.25)] hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                }`}
              >
                Order again
              </button>

              {orderNumber ? (
                <Link
                  to={`/track-order/${orderNumber}`}
                  className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  Track Order
                </Link>
              ) : null}

              {checkoutTruthStatus === "failed" && orderNumber ? (
                <Link
                  to={`/track-order/${orderNumber}`}
                  className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-extrabold text-red-700 transition hover:-translate-y-0.5 hover:bg-red-100"
                >
                  Retry payment
                </Link>
              ) : null}

              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-extrabold text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100"
                >
                  {whatsappButtonLabel(businessKind)}
                </a>
              ) : null}

              <Link
                to="/discover"
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              >
                Continue browsing
              </Link>

              <Link
                to={venueBrowsePath}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              >
                {businessKind === "grocery" || businessKind === "shop"
                  ? "Back to shop"
                  : "Back to menu"}
              </Link>
            </div>

            {resolvedCustomer || resolvedDiagnostics ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Order Recovery Details
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="text-sm text-slate-700">
                    <span className="font-black text-slate-900">Customer:</span>{" "}
                    {resolvedCustomer?.name ||
                      resolvedOrder?.customer_name ||
                      "--"}
                  </div>

                  <div className="text-sm text-slate-700">
                    <span className="font-black text-slate-900">Phone:</span>{" "}
                    {resolvedCustomer?.phone ||
                      resolvedOrder?.customer_phone ||
                      "--"}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

