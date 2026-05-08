import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api from "../services/api";
import { getEcho } from "../services/realtime";
import { usePageInitialFetch } from "../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../components/PageLoadState";
import { formatCurrency, resolveCurrencyCode } from "../utils/currency";
import { normalizeModifiers, renderModifiers } from "../utils/modifierDisplay";
import {
  formatOrderDeliveryAddress,
  formatOrderDeliveryNote,
  formatOrderReceiverSummary,
} from "../utils/orderDeliveryAddress";

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

function getOrderCurrency(order) {
  return resolveCurrencyCode(order?.currency, order?.payment_transaction?.currency);
}

function normalizeStatus(value) {
  return String(value || "").toLowerCase().trim();
}

function hasAttachedPaymentTransaction(order) {
  const id = order?.payment_transaction?.id;
  return id !== null && id !== undefined && String(id).trim() !== "";
}

function getEffectivePaymentStatus(order) {
  const transactionStatus = normalizeStatus(order?.payment_transaction?.status);

  if (hasAttachedPaymentTransaction(order) && transactionStatus) {
    return order.payment_transaction.status;
  }

  return order?.payment_status || "";
}

function getEffectiveTrackingStatus(order) {
  const rawStatus = normalizeStatus(order?.status);
  const dashboardStatusValues = [
    "pending",
    "confirmed",
    "preparing",
    "ready",
    "ready_for_delivery",
    "out_for_delivery",
    "completed",
    "cancelled",
    "canceled",
    "delivered",
  ];

  if (dashboardStatusValues.includes(rawStatus)) {
    return order.status;
  }

  return order?.normalized_status || order?.status || "";
}

function isDeliveryOrder(order) {
  return String(order?.delivery_type || "").toLowerCase() === "delivery";
}

function getTrackSteps(order) {
  if (isDeliveryOrder(order)) {
    return [
      { key: "pending", title: "Pending", hint: "We received your order" },
      {
        key: "confirmed",
        title: "Confirmed",
        hint: "The restaurant accepted it",
      },
      {
        key: "preparing",
        title: "Preparing",
        hint: "Preparing your order",
      },
      {
        key: "ready_for_delivery",
        title: "Ready for delivery",
        hint: "Packed and waiting to go out",
      },
      { key: "out_for_delivery", title: "On the way", hint: "Heading to you" },
      { key: "delivered", title: "Delivered", hint: "Enjoy your order" },
    ];
  }
  return [
    { key: "pending", title: "Pending", hint: "We received your order" },
    {
      key: "confirmed",
      title: "Confirmed",
      hint: "The restaurant accepted it",
    },
    {
      key: "preparing",
      title: "Preparing",
      hint: "Preparing your order",
    },
    { key: "ready", title: "Ready", hint: "Ready for pickup" },
    { key: "completed", title: "Completed", hint: "All set" },
  ];
}

function getStatusIndex(status, order, progress) {
  const value = normalizeStatus(status);
  const steps = getTrackSteps(order);
  const last = steps.length - 1;

  if (value === "cancelled" || value === "canceled") return -1;

  if (isDeliveryOrder(order)) {
    const map = {
      pending: 0,
      confirmed: 1,
      preparing: 2,
      ready: 3,
      ready_for_delivery: 3,
      out_for_delivery: 4,
      delivered: 5,
      completed: 5,
    };
    if (map[value] !== undefined) {
      return Math.min(map[value], last);
    }
  } else {
    const map = {
      pending: 0,
      confirmed: 1,
      preparing: 2,
      ready: 3,
      out_for_delivery: 3,
      ready_for_delivery: 3,
      completed: 4,
      delivered: 4,
    };
    if (map[value] !== undefined) {
      return Math.min(map[value], last);
    }
  }

  if (typeof progress === "number") {
    return Math.min(Math.max(Math.round((progress / 100) * last), 0), last);
  }

  return 0;
}

function withBackendLabel(meta, label) {
  return label ? { ...meta, label } : meta;
}

function getStatusMeta(status, statusLabel) {
  const value = normalizeStatus(status);

  if (value === "pending") {
    return withBackendLabel(
      {
        label: "Pending",
        classes: "bg-amber-100 text-amber-700 border-amber-200",
        message: "Your order was received and is waiting for confirmation.",
      },
      statusLabel
    );
  }

  if (value === "confirmed") {
    return withBackendLabel(
      {
        label: "Confirmed",
        classes: "bg-cyan-100 text-cyan-700 border-cyan-200",
        message: "The restaurant confirmed your order.",
      },
      statusLabel
    );
  }

  if (value === "preparing") {
    return withBackendLabel(
      {
        label: "Preparing",
        classes: "bg-blue-100 text-blue-700 border-blue-200",
        message: "Preparing your order.",
      },
      statusLabel
    );
  }

  if (value === "ready_for_delivery") {
    return withBackendLabel(
      {
        label: "Ready for delivery",
        classes: "bg-purple-100 text-purple-700 border-purple-200",
        message: "Your order is packed and will head out for delivery soon.",
      },
      statusLabel
    );
  }

  if (value === "ready") {
    return withBackendLabel(
      {
        label: "Ready",
        classes: "bg-purple-100 text-purple-700 border-purple-200",
        message: "Your order is ready for pickup or handoff.",
      },
      statusLabel
    );
  }

  if (value === "out_for_delivery") {
    return withBackendLabel(
      {
        label: "On the way",
        classes: "bg-purple-100 text-purple-700 border-purple-200",
        message: "Your order is on the way to you.",
      },
      statusLabel
    );
  }

  if (value === "delivered") {
    return withBackendLabel(
      {
        label: "Delivered",
        classes: "bg-emerald-100 text-emerald-700 border-emerald-200",
        message: "Your order was delivered. Enjoy.",
      },
      statusLabel
    );
  }

  if (value === "completed") {
    return withBackendLabel(
      {
        label: "Completed",
        classes: "bg-emerald-100 text-emerald-700 border-emerald-200",
        message: "Your order is complete. Thank you.",
      },
      statusLabel
    );
  }

  if (value === "cancelled" || value === "canceled") {
    return withBackendLabel(
      {
        label: "Cancelled",
        classes: "bg-red-100 text-red-700 border-red-200",
        message: "This order was cancelled.",
      },
      statusLabel
    );
  }

  return withBackendLabel(
    {
      label: "Processing",
      classes: "bg-slate-100 text-slate-700 border-slate-200",
      message: "Your order is being processed.",
    },
    statusLabel
  );
}

function getPaymentMeta(status) {
  const value = normalizeStatus(status);

  if (value === "paid" || value === "verified" || value === "completed") {
    return {
      label:
        value === "verified"
          ? "Verified"
          : value === "completed"
            ? "Completed"
            : "Paid",
      classes: "bg-emerald-100 text-emerald-700 border-emerald-200",
      message: "Your payment has been confirmed successfully.",
    };
  }

  if (value === "pending") {
    return {
      label: "Pending",
      classes: "bg-amber-100 text-amber-700 border-amber-200",
      message: "Your payment is still being processed.",
    };
  }

  if (value === "unpaid") {
    return {
      label: "Unpaid",
      classes: "bg-slate-100 text-slate-700 border-slate-200",
      message: "Payment will be handled directly with the restaurant.",
    };
  }

  if (["failed", "rejected"].includes(value)) {
    return {
      label: "Failed",
      classes: "bg-red-100 text-red-700 border-red-200",
      message: "Payment was not completed successfully.",
    };
  }

  if (value === "cancelled" || value === "canceled") {
    return {
      label: "Cancelled",
      classes: "bg-red-100 text-red-700 border-red-200",
      message: "Payment was cancelled before completion.",
    };
  }

  if (value === "refunded") {
    return {
      label: "Refunded",
      classes: "bg-blue-100 text-blue-700 border-blue-200",
      message: "This payment was refunded.",
    };
  }

  if (value === "voided") {
    return {
      label: "Voided",
      classes: "bg-cyan-100 text-cyan-700 border-cyan-200",
      message: "This payment was voided.",
    };
  }

  return {
    label: "--",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    message: "Payment status is not available yet.",
  };
}

function getTrackingHeadline(status) {
  const value = normalizeStatus(status);

  if (value === "pending") return "Your order is waiting for confirmation";
  if (value === "confirmed") return "Your order has been confirmed";
  if (value === "preparing") return "Preparing your order";
  if (value === "ready_for_delivery") return "Ready for delivery";
  if (value === "ready") return "Your order is ready";
  if (value === "out_for_delivery") return "On the way";
  if (value === "delivered") return "Delivered";
  if (value === "completed") {
    return "Your order is complete";
  }
  if (value === "cancelled" || value === "canceled") {
    return "Your order was cancelled";
  }

  return "Your order is being processed";
}

// Polling interval used ONLY when the realtime websocket is unavailable.
// Keep it well above the backend throttle (10/min) so refreshes never 429.
const FALLBACK_POLL_INTERVAL_MS = 20000;

function ReviewSection({ orderNumber }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!rating) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post(`/public/orders/${orderNumber}/review`, {
        rating,
        comment: comment.trim() || null,
      });
      if (res?.data?.success) {
        setDone(true);
      }
    } catch (err) {
      const data = err?.response?.data;
      if (data?.already_reviewed) {
        setDone(true);
        return;
      }
      setError(data?.message || "Failed to submit. Please try again.");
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
      <h3 className="text-lg font-black text-slate-900">Rate this order</h3>
      <p className="mt-1 text-sm text-slate-500">How was your experience?</p>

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
          disabled={!rating || submitting}
          className="inline-flex w-full items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting…" : "Submit review"}
        </button>
      </form>
    </div>
  );
}

export default function TrackOrderPage() {
  const { orderNumber } = useParams();
  const location = useLocation();

  const initialOrder = location.state?.order ?? null;
  const initialItems = Array.isArray(location.state?.order?.items)
    ? location.state.order.items
    : Array.isArray(location.state?.items)
    ? location.state.items
    : [];
  const initialSlug = location.state?.slug ?? null;
  const initialTrackingToken = location.state?.order?.tracking_token ?? null;

  const {
    ready,
    loading: pageLoadLoading,
    error: pageLoadError,
    refreshing,
    refreshError,
    run: runTrackFetch,
  } = usePageInitialFetch({ initialSuccess: Boolean(initialOrder) });

  const [order, setOrder] = useState(initialOrder);
  const [items, setItems] = useState(initialItems);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [trackingToken, setTrackingToken] = useState(initialTrackingToken);

  const loadOrderRef = useRef(null);

  const loadOrder = useCallback(
    async ({ silent = false } = {}) => {
      return runTrackFetch(
        async () => {
          try {
            const response = await api.get(
              `/public/orders/track/${orderNumber}`
            );
            const responseOrder = response?.data?.order ?? null;
            const responseItems = Array.isArray(responseOrder?.items)
              ? responseOrder.items
              : [];

            setOrder(responseOrder);
            setItems(responseItems);
            setTrackingToken(responseOrder?.tracking_token ?? null);
            return responseOrder;
          } catch (err) {
            if (silent && err?.response?.status === 429) {
              return null;
            }
            throw err;
          }
        },
        { silent, fallbackMessage: "Failed to load order." }
      );
    },
    [orderNumber, runTrackFetch]
  );

  loadOrderRef.current = loadOrder;

  // Initial load (always run once per orderNumber). Router state: first fetch
  // is silent so flash content isn't replaced by a full blocking load.
  useEffect(() => {
    if (!orderNumber) return undefined;

    void loadOrderRef.current?.({
      silent: Boolean(initialOrder),
    });
    return undefined;
  }, [orderNumber, loadOrder, initialOrder]);

  // Realtime: try to connect and track whether we're actually connected.
  // While connected we do NOT poll; if we drop, we fall back to a slow poll.
  useEffect(() => {
    if (!orderNumber || !trackingToken) {
      return undefined;
    }

    let echo = null;
    const channel = `order-tracking.${orderNumber}.${trackingToken}`;
    let connection = null;
    let connectedHandler = null;
    let disconnectedHandler = null;
    let errorHandler = null;

    try {
      echo = getEcho();

      echo.channel(channel).listen(".order.tracking.updated", (event) => {
        setOrder((prev) => {
          if (!prev) {
            return prev;
          }

          const matchesNumber =
            String(prev.order_number || orderNumber) ===
            String(event.order_number || "");

          if (!matchesNumber) {
            return prev;
          }

          return {
            ...prev,
            status: event.status ?? prev.status,
            normalized_status: event.normalized_status ?? prev.normalized_status,
            status_label: event.status_label ?? prev.status_label,
            status_progress: event.status_progress ?? prev.status_progress,
            payment_status: event.payment_status ?? prev.payment_status,
            updated_at: event.updated_at ?? prev.updated_at,
          };
        });

        // Opportunistic full refresh to pick up fields not in the event
        // payload. Safe: happens only when an actual event arrives.
        void loadOrderRef.current?.({ silent: true });
      });

      connection = echo?.connector?.pusher?.connection || null;

      if (connection) {
        const currentState = String(connection.state || "").toLowerCase();
        if (currentState === "connected") {
          setRealtimeConnected(true);
        }

        connectedHandler = () => setRealtimeConnected(true);
        disconnectedHandler = () => setRealtimeConnected(false);
        errorHandler = () => setRealtimeConnected(false);

        connection.bind("connected", connectedHandler);
        connection.bind("disconnected", disconnectedHandler);
        connection.bind("unavailable", disconnectedHandler);
        connection.bind("failed", disconnectedHandler);
        connection.bind("error", errorHandler);
      }
    } catch (e) {
      console.warn("Realtime not connected:", e);
      setRealtimeConnected(false);
    }

    return () => {
      try {
        if (connection) {
          if (connectedHandler) connection.unbind("connected", connectedHandler);
          if (disconnectedHandler) {
            connection.unbind("disconnected", disconnectedHandler);
            connection.unbind("unavailable", disconnectedHandler);
            connection.unbind("failed", disconnectedHandler);
          }
          if (errorHandler) connection.unbind("error", errorHandler);
        }
      } catch (unbindError) {
        console.warn("Realtime unbind failed:", unbindError);
      }

      if (echo) {
        try {
          echo.leave(channel);
        } catch (leaveError) {
          console.warn("Realtime leave failed:", leaveError);
        }
      }
    };
  }, [orderNumber, trackingToken]);

  // Fallback polling — ONLY runs when realtime is not connected.
  // Interval is intentionally 20s to stay well below the backend throttle.
  useEffect(() => {
    if (!orderNumber) return undefined;
    if (realtimeConnected) return undefined;

    const interval = setInterval(() => {
      loadOrderRef.current?.({ silent: true });
    }, FALLBACK_POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [orderNumber, realtimeConnected]);

  const effectiveTrackingStatus = useMemo(
    () => getEffectiveTrackingStatus(order),
    [order]
  );
  const effectivePaymentStatus = useMemo(
    () => getEffectivePaymentStatus(order),
    [order]
  );
  const statusMeta = useMemo(
    () => getStatusMeta(effectiveTrackingStatus, order?.status_label),
    [effectiveTrackingStatus, order]
  );
  const paymentMeta = useMemo(
    () => getPaymentMeta(effectivePaymentStatus),
    [effectivePaymentStatus]
  );
  const trackSteps = useMemo(() => getTrackSteps(order), [order]);
  const orderCurrency = useMemo(() => getOrderCurrency(order), [order]);
  const formattedDeliveryAddress = useMemo(
    () => formatOrderDeliveryAddress(order),
    [order]
  );
  const receiverSummary = useMemo(() => formatOrderReceiverSummary(order), [order]);
  const deliveryNote = useMemo(() => formatOrderDeliveryNote(order), [order]);

  const currentStepIndex = useMemo(
    () => getStatusIndex(effectiveTrackingStatus, order, order?.status_progress),
    [effectiveTrackingStatus, order]
  );
  const trackingHeadline = useMemo(
    () => getTrackingHeadline(effectiveTrackingStatus),
    [effectiveTrackingStatus]
  );
  const terminalSuccessTracking = useMemo(
    () => ["delivered", "completed"].includes(normalizeStatus(effectiveTrackingStatus)),
    [effectiveTrackingStatus]
  );
  const failedTracking = useMemo(
    () =>
      ["cancelled", "canceled", "failed", "rejected"].includes(
        normalizeStatus(effectiveTrackingStatus)
      ),
    [effectiveTrackingStatus]
  );

  const restaurantSlug = order?.restaurant_slug || initialSlug || null;
  const restaurantName = order?.restaurant_name || "Restaurant";

  if (pageLoadLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <PageLoadingPanel title="Track order" message="Loading order…" />
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <PageErrorPanel
            title="Order not found"
            message={pageLoadError}
            onRetry={() =>
              void loadOrder({ silent: Boolean(initialOrder) })
            }
            retryLabel="Try again"
          />

          {restaurantSlug ? (
            <div className="mt-6 flex flex-col items-center sm:flex-row sm:justify-center">
              <Link
                to={`/menu/${restaurantSlug}`}
                className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
              >
                Back to menu
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
            <h1 className="text-2xl font-black text-slate-900">
              Order not found
            </h1>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20 text-slate-900">
      <div className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-black text-slate-900 sm:text-base">
              Track Order
            </h1>
            <p className="truncate text-xs text-slate-500">
              {restaurantName} · #{order.order_number}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadOrder({ silent: true })}
            className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)]"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:py-6">
        <PageRefreshErrorBanner message={refreshError} />

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-red-700">
                  Order Tracking
                </span>

                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${statusMeta.classes}`}
                >
                  {statusMeta.label}
                </span>

                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${paymentMeta.classes}`}
                >
                  Payment {paymentMeta.label}
                </span>
              </div>

              <h2 className="text-3xl font-black text-slate-900">
                {trackingHeadline}
              </h2>

              <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
                {statusMeta.message}
              </p>

              <p className="mt-2 text-sm leading-7 text-slate-500 sm:text-base">
                {paymentMeta.message}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  Order #{order.order_number}
                </span>

                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold capitalize text-slate-600">
                  {order.delivery_type || "Order"}
                </span>

                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold capitalize text-slate-600">
                  {order.payment_method || "Payment"}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#fef2f2] via-white to-[#FFF1EE] px-5 py-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                Total
              </p>
              <p className="mt-2 text-3xl font-black text-slate-900">
                {formatMoney(order.total, orderCurrency)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1.06fr_0.94fr]">
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h3 className="text-xl font-black text-slate-900">
                  Order progress
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {realtimeConnected
                    ? "Live status updates stream in automatically."
                    : "Live status updates refresh automatically every few seconds."}
                </p>
              </div>

              {["cancelled", "canceled"].includes(
                normalizeStatus(effectiveTrackingStatus)
              ) ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                  <p className="text-lg font-black text-red-700">
                    Order cancelled
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-primary)]">
                    This order is no longer active. Contact the restaurant if
                    you need more details.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {trackSteps.map((step, index) => {
                    const isCompleted = terminalSuccessTracking
                      ? currentStepIndex >= index
                      : currentStepIndex > index;
                    const isCurrent = !terminalSuccessTracking && currentStepIndex === index;
                    const isFailedCurrent = failedTracking && isCurrent;

                    return (
                      <div key={step.key} className="flex items-start gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-black ${
                              isCompleted
                                ? "bg-emerald-500 text-white"
                                : isFailedCurrent
                                  ? "bg-[var(--color-primary)] text-white"
                                  : isCurrent
                                    ? "bg-sky-600 text-white"
                                    : "bg-slate-100 text-slate-400"
                            } ${isFailedCurrent ? "ring-4 ring-red-100" : isCurrent ? "ring-4 ring-sky-100" : ""}`}
                          >
                            {isCompleted ? "✓" : index + 1}
                          </div>

                          {index < trackSteps.length - 1 && (
                            <div
                              className={`mt-2 h-10 w-1 rounded-full ${
                                (terminalSuccessTracking
                                  ? currentStepIndex >= index
                                  : currentStepIndex > index)
                                  ? "bg-emerald-500"
                                  : "bg-slate-100"
                              }`}
                            />
                          )}
                        </div>

                        <div className="pt-1">
                          <p
                            className={`text-base font-black ${
                              isCompleted || isCurrent ? "text-slate-900" : "text-slate-400"
                            }`}
                          >
                            {step.title}
                          </p>
                          <p
                            className={`mt-1 text-sm ${
                              isCompleted || isCurrent ? "text-slate-600" : "text-slate-400"
                            }`}
                          >
                            {step.hint}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h3 className="text-xl font-black text-slate-900">
                  Order details
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Customer and delivery information for this order.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Order Number
                  </p>
                  <p className="mt-1 text-base font-black text-slate-900">
                    {order.order_number}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Status
                  </p>
                  <div className="mt-2">
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.classes}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Payment Status
                  </p>
                  <div className="mt-2">
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${paymentMeta.classes}`}
                    >
                      {paymentMeta.label}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Payment Method
                  </p>
                  <p className="mt-1 text-base font-semibold capitalize text-slate-900">
                    {order.payment_method || "--"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Customer
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900">
                    {order.customer_name || "Guest"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Phone
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900">
                    {order.customer_phone || "--"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Delivery Type
                  </p>
                  <p className="mt-1 text-base font-semibold capitalize text-slate-900">
                    {order.delivery_type || "--"}
                  </p>
                </div>
              </div>

              {String(order.delivery_type || "").toLowerCase() === "delivery" &&
              (order.assigned_driver_name || order.assigned_driver_phone) ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Delivery contact
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {order.assigned_driver_name || "—"}
                  </p>
                  {order.assigned_driver_phone ? (
                    <p className="mt-1 text-sm text-slate-600">
                      {order.assigned_driver_phone}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {formattedDeliveryAddress ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Address
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {formattedDeliveryAddress}
                  </p>
                </div>
              ) : null}

              {receiverSummary ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Receiver
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {receiverSummary}
                  </p>
                </div>
              ) : null}

              {deliveryNote ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Delivery Note
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {deliveryNote}
                  </p>
                </div>
              ) : null}

              {order.table_number ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Table Number
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {order.table_number}
                  </p>
                </div>
              ) : null}

              {order.notes && !deliveryNote ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Notes
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {order.notes}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black text-slate-900">Items</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    What is included in this order.
                  </p>
                </div>

                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                  {Array.isArray(items) ? items.length : 0} lines
                </span>
              </div>

              {Array.isArray(items) && items.length > 0 ? (
                <div className="space-y-3">
                  {items.map((item, index) => {
                    const lineTotal =
                      item?.total_price && Number(item.total_price) > 0
                        ? item.total_price
                        : Number(item?.price || 0) * Number(item?.quantity || 1);
                    const selectedOptionsText = renderModifiers(
                      normalizeModifiers(item)
                    );

                    return (
                      <div
                        key={`${item.id || item.item_name}-${index}`}
                        className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-black text-slate-900">
                              {item.item_name || "Item"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Qty {Number(item.quantity || 1)} ×{" "}
                              {formatMoney(
                                item.price,
                                resolveCurrencyCode(item?.currency, orderCurrency)
                              )}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-sm font-black text-slate-900">
                              {formatMoney(
                                lineTotal,
                                resolveCurrencyCode(item?.currency, orderCurrency)
                              )}
                            </p>
                          </div>
                        </div>

                        {selectedOptionsText ? (
                          <p className="mt-2 line-clamp-1 text-xs font-semibold text-slate-500">
                            {selectedOptionsText}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  No item details available for this order yet.
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-xl font-black text-slate-900">
                Payment summary
              </h3>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(order.subtotal, orderCurrency)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Delivery fee</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(order.delivery_fee, orderCurrency)}
                  </span>
                </div>

                {order?.vat_enabled ? (
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>
                      {order?.vat_included_in_prices ? "VAT included" : order?.vat_label || "VAT"} ({Number(order?.vat_percentage || 0)}%)
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatMoney(order?.vat_amount, orderCurrency)}
                    </span>
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Payment status</span>
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${paymentMeta.classes}`}
                  >
                    {paymentMeta.label}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-base font-black text-slate-900">
                    Total
                  </span>
                  <span className="text-xl font-black text-red-700">
                    {formatMoney(order.total, orderCurrency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-lg font-black text-slate-900">Actions</h3>

              <div className="mt-4 flex flex-col gap-3">
                {restaurantSlug ? (
                  <Link
                    to={`/menu/${restaurantSlug}`}
                    className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                  >
                    Back to menu
                  </Link>
                ) : null}

                <button
                  type="button"
                  onClick={() => loadOrder({ silent: true })}
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-red-500 hover:text-[var(--color-secondary)]"
                >
                  {refreshing ? "Refreshing..." : "Refresh status"}
                </button>
              </div>
            </div>

            {terminalSuccessTracking ? (
              <ReviewSection orderNumber={order.order_number} />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

