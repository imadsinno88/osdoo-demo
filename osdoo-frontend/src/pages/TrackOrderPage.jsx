import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api from "../services/api";
import { getEcho } from "../services/realtime";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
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
  return order?.normalized_status || order?.status || "";
}

function getStatusIndex(status, progress) {
  const value = normalizeStatus(status);

  if (value === "cancelled" || value === "canceled") return -1;
  if (value === "pending") return 0;
  if (value === "confirmed") return 1;
  if (value === "preparing") return 2;
  if (value === "ready" || value === "out_for_delivery") return 3;
  if (value === "completed" || value === "delivered") return 4;

  if (typeof progress === "number") {
    if (progress >= 100) return 4;
    if (progress >= 70) return 3;
    if (progress >= 50) return 2;
    if (progress >= 25) return 1;
    if (progress >= 10) return 0;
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
        message: "Your order is now being prepared.",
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
        label: "Out for Delivery",
        classes: "bg-purple-100 text-purple-700 border-purple-200",
        message: "Your order is on its way.",
      },
      statusLabel
    );
  }

  if (value === "completed" || value === "delivered") {
    return withBackendLabel(
      {
        label: value === "delivered" ? "Delivered" : "Completed",
        classes: "bg-emerald-100 text-emerald-700 border-emerald-200",
        message: "Your order has been completed successfully.",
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

  if (value === "paid" || value === "verified") {
    return {
      label: value === "verified" ? "Verified" : "Paid",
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
  if (value === "preparing") return "Your order is being prepared";
  if (value === "ready") return "Your order is ready";
  if (value === "out_for_delivery") return "Your order is on the way";
  if (value === "completed" || value === "delivered") {
    return "Your order is complete";
  }
  if (value === "cancelled" || value === "canceled") {
    return "Your order was cancelled";
  }

  return "Your order is being processed";
}

const TRACK_STEPS = [
  { key: "pending", title: "Pending", hint: "Order received" },
  { key: "confirmed", title: "Confirmed", hint: "Restaurant accepted it" },
  { key: "preparing", title: "Preparing", hint: "Kitchen is working on it" },
  { key: "ready", title: "Ready", hint: "Ready for handoff" },
  { key: "completed", title: "Completed", hint: "Order finished" },
];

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

  const [order, setOrder] = useState(initialOrder);
  const [items, setItems] = useState(initialItems);
  const [loading, setLoading] = useState(!initialOrder);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadOrder({ silent = false } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get(`/public/orders/track/${orderNumber}`);
      const responseOrder = response?.data?.order ?? null;
      const responseItems = Array.isArray(responseOrder?.items)
        ? responseOrder.items
        : [];

      setOrder(responseOrder);
      setItems(responseItems);
    } catch (err) {
      console.error("Failed to load tracked order:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load order."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadOrder();

    const interval = setInterval(() => {
      loadOrder({ silent: true });
    }, 8000);

    return () => {
      clearInterval(interval);
    };
  }, [orderNumber]);

  useEffect(() => {
    if (!orderNumber) {
      return undefined;
    }

    let echo = null;
    const channel = `order-tracking.${orderNumber}`;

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
            payment_transaction:
              event.payment_transaction ?? prev.payment_transaction,
            total: typeof event.total === "number" ? event.total : prev.total,
            updated_at: event.updated_at ?? prev.updated_at,
          };
        });

        void loadOrder({ silent: true });
      });
    } catch (e) {
      console.warn("Realtime not connected:", e);
    }

    return () => {
      if (echo) {
        echo.leave(channel);
      }
    };
  }, [orderNumber]);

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
  const currentStepIndex = useMemo(
    () => getStatusIndex(effectiveTrackingStatus, order?.status_progress),
    [effectiveTrackingStatus, order]
  );
  const trackingHeadline = useMemo(
    () => getTrackingHeadline(effectiveTrackingStatus),
    [effectiveTrackingStatus]
  );

  const restaurantSlug = order?.restaurant_slug || initialSlug || null;
  const restaurantName = order?.restaurant_name || "Restaurant";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-4">
          <div className="h-14 rounded-2xl bg-white" />
          <div className="h-52 rounded-[30px] bg-white" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_0.9fr]">
            <div className="h-[420px] rounded-[28px] bg-white" />
            <div className="h-[420px] rounded-[28px] bg-white" />
          </div>
        </div>
      </div>
    );
  }

  if (!order && error) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-3xl">
              !
            </div>

            <h1 className="text-2xl font-black text-slate-900">
              Order not found
            </h1>

            <p className="mt-3 text-sm leading-6 text-slate-500">{error}</p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {restaurantSlug ? (
                <Link
                  to={`/menu/${restaurantSlug}`}
                  className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
                >
                  Back to menu
                </Link>
              ) : null}

              <button
                type="button"
                onClick={() => loadOrder()}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-500 hover:text-teal-700"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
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
            className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#14B8A6] px-4 py-2.5 text-sm font-bold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)]"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-5 sm:py-6">
        <div className="rounded-[36px] border border-slate-200 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-700">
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

            <div className="rounded-[28px] border border-slate-200 bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF1EE] px-5 py-4 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                Total
              </p>
              <p className="mt-2 text-3xl font-black text-slate-900">
                {formatMoney(order.total)}
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1.06fr_0.94fr]">
          <div className="space-y-5">
            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="mb-5">
                <h3 className="text-xl font-black text-slate-900">
                  Order progress
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Live status updates refresh automatically every few seconds.
                </p>
              </div>

              {["cancelled", "canceled"].includes(
                normalizeStatus(effectiveTrackingStatus)
              ) ? (
                <div className="rounded-[24px] border border-red-200 bg-red-50 p-5">
                  <p className="text-lg font-black text-red-700">
                    Order cancelled
                  </p>
                  <p className="mt-2 text-sm leading-6 text-red-600">
                    This order is no longer active. Contact the restaurant if
                    you need more details.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {TRACK_STEPS.map((step, index) => {
                    const isCompleted = currentStepIndex >= index;
                    const isCurrent = currentStepIndex === index;

                    return (
                      <div key={step.key} className="flex items-start gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-black ${
                              isCompleted
                                ? "bg-[#14B8A6] text-white"
                                : "bg-slate-100 text-slate-400"
                            } ${isCurrent ? "ring-4 ring-teal-100" : ""}`}
                          >
                            {isCompleted ? "✓" : index + 1}
                          </div>

                          {index < TRACK_STEPS.length - 1 && (
                            <div
                              className={`mt-2 h-10 w-1 rounded-full ${
                                currentStepIndex > index
                                  ? "bg-[#14B8A6]"
                                  : "bg-slate-100"
                              }`}
                            />
                          )}
                        </div>

                        <div className="pt-1">
                          <p
                            className={`text-base font-black ${
                              isCompleted ? "text-slate-900" : "text-slate-400"
                            }`}
                          >
                            {step.title}
                          </p>
                          <p
                            className={`mt-1 text-sm ${
                              isCompleted ? "text-slate-600" : "text-slate-400"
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

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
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

              {order.customer_address ? (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Address
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {order.customer_address}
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

              {order.notes ? (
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
            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black text-slate-900">Items</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    What is included in this order.
                  </p>
                </div>

                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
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
                              {formatMoney(item.price)}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-sm font-black text-slate-900">
                              {formatMoney(lineTotal)}
                            </p>
                          </div>
                        </div>

                        {Array.isArray(item.options) && item.options.length > 0 ? (
                          <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-3 py-3">
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                              Selected Options
                            </p>

                            <div className="mt-2 space-y-2">
                              {item.options.map((option, optionIndex) => (
                                <div
                                  key={`${option.id || option.option_name}-${optionIndex}`}
                                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                                >
                                  <span className="text-sm font-medium text-slate-700">
                                    {option.option_name || "Option"}
                                  </span>
                                  <span className="text-sm font-bold text-slate-900">
                                    {formatMoney(option.price)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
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

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
              <h3 className="text-xl font-black text-slate-900">
                Payment summary
              </h3>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(order.subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Delivery fee</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(order.delivery_fee)}
                  </span>
                </div>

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
                  <span className="text-xl font-black text-teal-700">
                    {formatMoney(order.total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
              <h3 className="text-lg font-black text-slate-900">Actions</h3>

              <div className="mt-4 flex flex-col gap-3">
                {restaurantSlug ? (
                  <Link
                    to={`/menu/${restaurantSlug}`}
                    className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
                  >
                    Back to menu
                  </Link>
                ) : null}

                <button
                  type="button"
                  onClick={() => loadOrder({ silent: true })}
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-500 hover:text-teal-700"
                >
                  {refreshing ? "Refreshing..." : "Refresh status"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
