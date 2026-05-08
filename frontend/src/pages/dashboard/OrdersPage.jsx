import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getOrders,
  getOrderDetails,
  updateOrderDeliveryAssignment,
  updateOrderStatus,
} from "../../services/orderService";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import { verifyPayment, rejectPayment } from "../../services/paymentService";
import { openWhatsApp } from "../../utils/whatsapp";
import { getEcho } from "../../services/realtime";
import api from "../../services/api";
import { getSettings } from "../../services/settingsService";
import { listRestaurantDrivers } from "../../services/restaurantDriverService";
import { getStoredRestaurant, getStoredUser } from "../../utils/authStorage";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import { normalizeModifiers, renderModifiers } from "../../utils/modifierDisplay";
import {
  formatOrderDeliveryAddress,
  formatOrderDeliveryNote,
  formatOrderReceiverSummary,
} from "../../utils/orderDeliveryAddress";

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

function getOrderCurrency(order, fallback = null) {
  return resolveCurrencyCode(
    order?.currency,
    order?.payment_transaction?.currency,
    fallback
  );
}

function formatDate(value) {
  if (!value) return "--";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

function normalizeStatus(value) {
  return String(value || "").toLowerCase().trim();
}

function getEffectivePaymentStatus(order) {
  const raw = order?.payment_transaction;
  if (raw && raw.status != null && String(raw.status).trim() !== "") {
    return raw.status;
  }
  return order?.payment_status;
}

const PAID_EQUIVALENT_STATUSES = new Set(["verified", "paid", "completed", "success"]);

function hasPaymentStatusMismatch(order) {
  const transactionStatus = normalizeStatus(order?.payment_transaction?.status);
  const orderPaymentStatus = normalizeStatus(order?.payment_status);
  if (!transactionStatus || !orderPaymentStatus) return false;
  if (
    PAID_EQUIVALENT_STATUSES.has(transactionStatus) &&
    PAID_EQUIVALENT_STATUSES.has(orderPaymentStatus)
  ) {
    return false;
  }
  return transactionStatus !== orderPaymentStatus;
}

function getStatusBadgeClass(status) {
  const value = normalizeStatus(status);

  if (value === "pending") {
    return "bg-amber-100 text-amber-700 border border-amber-200";
  }

  if (
    [
      "confirmed",
      "preparing",
      "ready",
      "ready_for_delivery",
      "out_for_delivery",
    ].includes(value)
  ) {
    return "bg-cyan-100 text-cyan-700 border border-cyan-200";
  }

  if (["completed", "delivered"].includes(value)) {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }

  if (value === "cancelled") {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function getPaymentBadgeClass(status) {
  const value = normalizeStatus(status);

  if (value === "paid" || value === "verified" || value === "completed") {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }

  if (value === "pending" || value === "unpaid") {
    return "bg-amber-100 text-amber-700 border border-amber-200";
  }

  if (["failed", "rejected"].includes(value)) {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  if (["refunded", "voided"].includes(value)) {
    return "bg-blue-100 text-blue-700 border border-blue-200";
  }

  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function getTransactionBadgeClass(status) {
  const value = String(status || "").toLowerCase();

  if (value === "verified" || value === "paid") {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }

  if (value === "pending") {
    return "bg-amber-100 text-amber-700 border border-amber-200";
  }

  if (["rejected", "failed"].includes(value)) {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  if (["refunded", "voided"].includes(value)) {
    return "bg-blue-100 text-blue-700 border border-blue-200";
  }

  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function normalizeItems(items) {
  if (Array.isArray(items)) return items;
  return [];
}

function getStoredRestaurantId() {
  try {
    const storedRestaurant = getStoredRestaurant();
    if (storedRestaurant?.id) {
      return Number(storedRestaurant.id);
    }
  } catch (error) {
    console.error("Failed to read stored restaurant:", error);
  }

  try {
    const storedUser = getStoredUser();
    if (storedUser?.restaurant_id) {
      return Number(storedUser.restaurant_id);
    }
  } catch (error) {
    console.error("Failed to read stored user:", error);
  }

  return null;
}

function hasOwnValue(source, key) {
  return Object.prototype.hasOwnProperty.call(source || {}, key);
}

function patchOrderSummary(order, event) {
  if (!order || !event) return order;

  const next = { ...order };

  if (hasOwnValue(event, "id")) {
    next.id = event.id;
  }

  if (hasOwnValue(event, "order_number")) {
    next.order_number = event.order_number;
  }

  if (hasOwnValue(event, "status")) {
    next.status = event.status;
  }

  if (hasOwnValue(event, "payment_status")) {
    next.payment_status = event.payment_status;
  }

  if (hasOwnValue(event, "total")) {
    next.total = typeof event.total === "number" ? event.total : order.total;
  }

  if (hasOwnValue(event, "updated_at")) {
    next.updated_at = event.updated_at;
  }

  if (hasOwnValue(event, "assigned_driver_user_id")) {
    next.assigned_driver_user_id = event.assigned_driver_user_id;
  }
  if (hasOwnValue(event, "assigned_driver_name")) {
    next.assigned_driver_name = event.assigned_driver_name;
  }
  if (hasOwnValue(event, "assigned_driver_phone")) {
    next.assigned_driver_phone = event.assigned_driver_phone;
  }
  if (hasOwnValue(event, "driver_assignment_status")) {
    next.driver_assignment_status = event.driver_assignment_status;
  }

  return next;
}

function buildRealtimeOrderSummary(event) {
  if (!event?.id) return null;

  const timestamp = event.updated_at || new Date().toISOString();

  return {
    id: event.id,
    order_number: event.order_number,
    status: event.status,
    payment_status: event.payment_status,
    total: typeof event.total === "number" ? event.total : 0,
    created_at: timestamp,
    updated_at: event.updated_at,
  };
}

function sortOrdersNewestFirst(orders) {
  return [...orders].sort(
    (a, b) =>
      new Date(b.created_at || b.updated_at || 0) -
      new Date(a.created_at || a.updated_at || 0)
  );
}

function isDeliveryOrder(order) {
  return String(order?.delivery_type || "").toLowerCase() === "delivery";
}

function driverAssignmentSummaryLine(order) {
  if (!isDeliveryOrder(order)) return null;
  const a = String(order?.driver_assignment_status || "").toLowerCase();
  if (!a) return null;
  if (a === "pending" && order?.assigned_driver_user_id) {
    return "Driver: waiting for response";
  }
  if (a === "accepted") {
    return "Driver: accepted";
  }
  if (a === "rejected" && !order?.assigned_driver_user_id) {
    return "Driver: declined (reassigning if auto-assign is on)";
  }
  if (a === "skipped" && !order?.assigned_driver_user_id) {
    return "Driver: skipped (reassigning if auto-assign is on)";
  }
  if (a === "timeout" && !order?.assigned_driver_user_id) {
    return "Driver: response timed out (reassigning if auto-assign is on)";
  }
  if (!order?.assigned_driver_user_id && a && a !== "pending") {
    return `Driver request: ${a}`;
  }
  return null;
}

function getStatusOptionsForOrder(order) {
  if (isDeliveryOrder(order)) {
    return [
      { value: "pending", label: "Pending" },
      { value: "confirmed", label: "Confirmed" },
      { value: "preparing", label: "Preparing" },
      { value: "ready", label: "Ready" },
      { value: "ready_for_delivery", label: "Ready for delivery" },
      { value: "out_for_delivery", label: "Out for delivery" },
      { value: "delivered", label: "Delivered" },
      { value: "completed", label: "Completed" },
      { value: "cancelled", label: "Cancelled" },
    ];
  }
  return [
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "preparing", label: "Preparing" },
    { value: "ready", label: "Ready" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
  ];
}

function buildPaymentAuditTrail(order) {
  const timeline = [];

  if (!order) return timeline;

  const txnWithId =
    order.payment_transaction?.id != null ? order.payment_transaction : null;
  const txnStatus =
    txnWithId && txnWithId.status != null && String(txnWithId.status).trim() !== ""
      ? txnWithId.status
      : null;
  const txnStatusNorm = normalizeStatus(txnStatus);
  const orderPaymentStatusNorm = normalizeStatus(order.payment_status);

  timeline.push({
    id: "created",
    title: "Order created",
    value: formatDate(order.created_at),
    tone: "slate",
  });

  if (order.payment_method) {
    timeline.push({
      id: "method",
      title: "Payment method",
      value: order.payment_method,
      tone: "slate",
    });
  }

  if (
    order.payment_status &&
    (!txnStatusNorm || orderPaymentStatusNorm === txnStatusNorm)
  ) {
    timeline.push({
      id: "payment-status",
      title: "Payment status",
      value: order.payment_status,
      tone:
        orderPaymentStatusNorm === "paid"
          ? "emerald"
          : ["failed", "rejected"].includes(orderPaymentStatusNorm)
          ? "red"
          : ["refunded", "voided"].includes(orderPaymentStatusNorm)
          ? "blue"
          : "amber",
    });
  }

  if (txnStatus) {
    timeline.push({
      id: "payment-transaction-status",
      title: "Gateway transaction status",
      value: txnStatus,
      tone:
        txnStatusNorm === "verified" || txnStatusNorm === "paid"
          ? "emerald"
          : txnStatusNorm === "pending"
            ? "amber"
            : txnStatusNorm === "rejected" || txnStatusNorm === "failed"
              ? "red"
              : ["refunded", "voided"].includes(txnStatusNorm)
                ? "blue"
                : "slate",
    });
  }

  const paymentTransaction = order.payment_transaction || {};
  const meta =
    order.payment_meta ||
    order.meta ||
    paymentTransaction.meta ||
    paymentTransaction.diagnostics ||
    {};
  const refundRequest = meta?.refund_request;
  const voidRequest = meta?.void_request;
  const sessionResponse = meta?.session_response;
  const statusResponse = meta?.status_response;
  const callbackPayload = meta?.callback_payload;

  if (
    sessionResponse?.payment_id ||
    sessionResponse?.redirect_url ||
    paymentTransaction?.reference
  ) {
    timeline.push({
      id: "session",
      title: "Checkout session created",
      value:
        sessionResponse?.payment_id ||
        paymentTransaction?.reference ||
        "Session created",
      tone: "teal",
    });
  }

  if (
    callbackPayload?.id ||
    callbackPayload?.order_status ||
    callbackPayload?.status
  ) {
    timeline.push({
      id: "callback",
      title: "Gateway callback received",
      value:
        callbackPayload?.order_status ||
        callbackPayload?.status ||
        callbackPayload?.id ||
        "Received",
      tone: "purple",
    });
  }

  if (statusResponse?.status) {
    timeline.push({
      id: "gateway-status",
      title: "Gateway final status",
      value: statusResponse.status,
      tone:
        String(statusResponse.status).toLowerCase() === "settled"
          ? "emerald"
          : String(statusResponse.status).toLowerCase() === "decline"
          ? "red"
          : "amber",
    });
  }

  if (refundRequest?.requested_at) {
    timeline.push({
      id: "refund",
      title: "Refund requested",
      value: `${refundRequest.amount || "--"} at ${refundRequest.requested_at}`,
      tone: "blue",
    });
  }

  if (voidRequest?.requested_at) {
    timeline.push({
      id: "void",
      title: "Void requested",
      value: voidRequest.requested_at,
      tone: "cyan",
    });
  }

  if (
    order.payment_verified_at ||
    paymentTransaction?.verified_at ||
    order?.verified_at
  ) {
    timeline.push({
      id: "verified-at",
      title: "Payment verified at",
      value: formatDate(
        order.payment_verified_at ||
          paymentTransaction?.verified_at ||
          order?.verified_at
      ),
      tone: "emerald",
    });
  }

  return timeline;
}

function getTimelineToneClasses(tone) {
  if (tone === "emerald") {
    return {
      dot: "bg-emerald-500",
      card: "border-emerald-200 bg-emerald-50",
      text: "text-emerald-700",
    };
  }

  if (tone === "red") {
    return {
      dot: "bg-red-500",
      card: "border-red-200 bg-red-50",
      text: "text-red-700",
    };
  }

  if (tone === "blue") {
    return {
      dot: "bg-blue-500",
      card: "border-blue-200 bg-blue-50",
      text: "text-blue-700",
    };
  }

  if (tone === "cyan") {
    return {
      dot: "bg-cyan-500",
      card: "border-cyan-200 bg-cyan-50",
      text: "text-cyan-700",
    };
  }

  if (tone === "purple") {
    return {
      dot: "bg-purple-500",
      card: "border-purple-200 bg-purple-50",
      text: "text-purple-700",
    };
  }

  if (tone === "teal") {
    return {
      dot: "bg-red-500",
      card: "border-red-200 bg-red-50",
      text: "text-red-700",
    };
  }

  if (tone === "amber") {
    return {
      dot: "bg-amber-500",
      card: "border-amber-200 bg-amber-50",
      text: "text-amber-700",
    };
  }

  return {
    dot: "bg-slate-400",
    card: "border-slate-200 bg-slate-50",
    text: "text-slate-700",
  };
}

function NotificationToast({ notification, onClose }) {
  if (!notification) return null;

  return (
    <div className="fixed right-4 top-4 z-[70] w-full max-w-sm">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-900">
              {notification.title}
            </div>
            <div className="mt-1 text-sm text-slate-600">
              {notification.message}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

function OrderDetailsModal({
  selectedOrder,
  selectedItems,
  detailsLoading,
  closeModal,
  selectedStatus,
  setSelectedStatus,
  handleStatusUpdate,
  statusLoading,
  paymentActionLoading,
  handleVerifyPayment,
  handleRejectPayment,
  handleMarkCashPaid,
  refreshOrderDetails,
  deliveryAutoAssign,
  deliveryDrivers,
  driversLoading,
}) {
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [linkedDriverId, setLinkedDriverId] = useState(null);
  const [driverSaving, setDriverSaving] = useState(false);
  const [driverMessage, setDriverMessage] = useState("");

  useEffect(() => {
    if (!selectedOrder) return;
    setDriverName(selectedOrder.assigned_driver_name || "");
    setDriverPhone(selectedOrder.assigned_driver_phone || "");
    const uid = selectedOrder.assigned_driver_user_id;
    setLinkedDriverId(
      uid !== undefined && uid !== null && uid !== "" ? Number(uid) : null
    );
    setDriverMessage("");
  }, [
    selectedOrder?.id,
    selectedOrder?.assigned_driver_name,
    selectedOrder?.assigned_driver_phone,
    selectedOrder?.assigned_driver_user_id,
  ]);

  if (!selectedOrder) return null;

  const statusOptions = getStatusOptionsForOrder(selectedOrder);
  const delivery = isDeliveryOrder(selectedOrder);

  const paymentTimeline = buildPaymentAuditTrail(selectedOrder);
  const safeSelectedItems = normalizeItems(selectedItems);
  const rawTxn = selectedOrder?.payment_transaction;
  const paymentTransaction =
    rawTxn && rawTxn.id != null && String(rawTxn.id).trim() !== ""
      ? rawTxn
      : null;
  const selectedOrderCurrency = getOrderCurrency(selectedOrder);
  const formattedDeliveryAddress = formatOrderDeliveryAddress(selectedOrder);
  const receiverSummary = formatOrderReceiverSummary(selectedOrder);
  const deliveryNote = formatOrderDeliveryNote(selectedOrder);
  const canManageTransaction =
    !!paymentTransaction &&
    normalizeStatus(paymentTransaction.status) === "pending";
  const paymentStatusesDiffer = hasPaymentStatusMismatch(selectedOrder);

  const canMarkCashPaid =
    !paymentTransaction &&
    String(selectedOrder.payment_method || "").toLowerCase() === "cash" &&
    String(selectedOrder.payment_status || "").toLowerCase() !== "paid";

  const effectivePaymentStatus = getEffectivePaymentStatus(selectedOrder);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
              Order Details
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
              {selectedOrder.order_number || `Order #${selectedOrder.id}`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Full order details, status management, and payment audit trail
            </p>
          </div>

          <button
            onClick={closeModal}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
          >
            Close
          </button>
        </div>

        {detailsLoading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-slate-500 shadow-sm">
            Loading details...
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(
                      selectedOrder.status
                    )}`}
                  >
                    Order: {selectedOrder.status || "pending"}
                  </span>

                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getPaymentBadgeClass(
                      effectivePaymentStatus
                    )}`}
                  >
                    Payment: {effectivePaymentStatus || "--"}
                  </span>

                  {paymentTransaction ? (
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getTransactionBadgeClass(
                        paymentTransaction.status
                      )}`}
                    >
                      Transaction: {paymentTransaction?.status ?? "—"}
                    </span>
                  ) : null}
                </div>

                {paymentStatusesDiffer ? (
                  <p className="mt-3 text-xs font-medium leading-relaxed text-slate-500">
                    {
                      "Order and payment status differ — using transaction as source of truth."
                    }
                  </p>
                ) : null}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Customer
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {selectedOrder.customer_name || "Guest"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Phone
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {selectedOrder.customer_phone || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Delivery Type
                    </p>
                    <p className="mt-1 text-sm font-semibold capitalize text-slate-700">
                      {selectedOrder.delivery_type || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Payment Method
                    </p>
                    <p className="mt-1 text-sm font-semibold capitalize text-slate-700">
                      {selectedOrder.payment_method || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Payment Reference
                    </p>
                    <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                      {selectedOrder.payment_reference ||
                        paymentTransaction?.reference ||
                        "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Payment Verified At
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(
                        selectedOrder.payment_verified_at ||
                          paymentTransaction?.verified_at
                      )}
                    </p>
                  </div>
                </div>

                {paymentTransaction ? (
                  <div className="mt-5 border-t border-slate-200 pt-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                          Transaction Provider
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {paymentTransaction.provider || "--"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                          Transaction Amount
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {formatMoney(
                            paymentTransaction.amount,
                            resolveCurrencyCode(
                              paymentTransaction.currency,
                              selectedOrderCurrency
                            )
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="mt-5 border-t border-slate-200 pt-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Address
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {formattedDeliveryAddress || "--"}
                  </p>
                </div>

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

                {selectedOrder.table_number ? (
                  <div className="mt-5 border-t border-slate-200 pt-5">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Table Number
                    </p>
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      {selectedOrder.table_number}
                    </p>
                  </div>
                ) : null}

                {selectedOrder.notes && !deliveryNote ? (
                  <div className="mt-5 border-t border-slate-200 pt-5">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Notes
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">
                      {selectedOrder.notes}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-sm font-medium text-slate-400">
                  Status Management
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <select
                    className="w-full flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                  >
                    {statusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleStatusUpdate()}
                    disabled={statusLoading}
                    className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {statusLoading ? "Saving..." : "Update Status"}
                  </button>
                </div>

                {delivery ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-3 sm:px-4">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                      Quick delivery steps
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[
                        { key: "preparing", label: "Preparing" },
                        {
                          key: "ready_for_delivery",
                          label: "Ready for delivery",
                        },
                        { key: "out_for_delivery", label: "Out for delivery" },
                        { key: "delivered", label: "Delivered" },
                      ].map((b) => (
                        <button
                          key={b.key}
                          type="button"
                          disabled={statusLoading}
                          onClick={() => handleStatusUpdate(b.key)}
                          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-800 shadow-sm transition hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {delivery && deliveryAutoAssign ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-4 sm:px-4">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                      Driver assignment
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Automatic delivery assignment is on. New delivery orders
                      are linked to a driver by the system. Manual changes here
                      are disabled — turn it off in Settings → Delivery if you
                      need to assign drivers yourself.
                    </p>
                    <div className="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                      <p className="text-xs font-bold text-slate-400">Contact</p>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {selectedOrder.assigned_driver_name || "—"}
                      </p>
                      {selectedOrder.assigned_driver_phone ? (
                        <p className="text-slate-600">
                          {selectedOrder.assigned_driver_phone}
                        </p>
                      ) : (
                        <p className="text-slate-400">—</p>
                      )}
                    </div>
                    {driverAssignmentSummaryLine(selectedOrder) ? (
                      <p className="mt-2 text-xs font-semibold text-amber-900">
                        {driverAssignmentSummaryLine(selectedOrder)}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {delivery && !deliveryAutoAssign ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-3 py-4 sm:px-4">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                      Driver assignment (optional)
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Link a driver account, or enter a name and phone for your
                      own reference. Customers may see this on order tracking.
                    </p>
                    {driverAssignmentSummaryLine(selectedOrder) ? (
                      <p className="mt-2 text-xs font-semibold text-amber-900">
                        {driverAssignmentSummaryLine(selectedOrder)}
                      </p>
                    ) : null}
                    <div className="mt-3">
                      <label className="block text-xs font-bold text-slate-500">
                        Linked driver
                      </label>
                      <select
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                        disabled={driverSaving || driversLoading}
                        value={linkedDriverId == null ? "" : String(linkedDriverId)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setLinkedDriverId(v === "" ? null : Number(v));
                        }}
                      >
                        <option value="">
                          {driversLoading
                            ? "Loading drivers…"
                            : "None (use name & phone only)"}
                        </option>
                        {Array.isArray(deliveryDrivers)
                          ? deliveryDrivers
                              .filter((d) => d.is_active !== false)
                              .map((d) => (
                                <option key={d.id} value={String(d.id)}>
                                  {d.name}
                                  {d.is_available === false
                                    ? " (unavailable)"
                                    : ""}
                                </option>
                              ))
                          : null}
                      </select>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Or set a free-text contact (no driver login):
                    </p>
                    <div className="mt-1 grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={driverName}
                        onChange={(e) => setDriverName(e.target.value)}
                        placeholder="Name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                        disabled={driverSaving}
                      />
                      <input
                        type="text"
                        value={driverPhone}
                        onChange={(e) => setDriverPhone(e.target.value)}
                        placeholder="Phone"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                        disabled={driverSaving}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={driverSaving}
                        onClick={async () => {
                          try {
                            setDriverSaving(true);
                            setDriverMessage("");
                            if (linkedDriverId != null) {
                              await updateOrderDeliveryAssignment(
                                selectedOrder.id,
                                { assigned_driver_user_id: linkedDriverId }
                              );
                            } else {
                              await updateOrderDeliveryAssignment(
                                selectedOrder.id,
                                {
                                  assigned_driver_user_id: null,
                                  name: driverName,
                                  phone: driverPhone,
                                }
                              );
                            }
                            if (typeof refreshOrderDetails === "function") {
                              await refreshOrderDetails(selectedOrder.id);
                            }
                            setDriverMessage("Saved.");
                          } catch (e) {
                            setDriverMessage(
                              e?.response?.data?.message ||
                                e?.message ||
                                "Could not save."
                            );
                          } finally {
                            setDriverSaving(false);
                          }
                        }}
                        className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {driverSaving ? "Saving…" : "Save driver / contact"}
                      </button>
                      {driverMessage ? (
                        <span
                          className={`text-xs font-semibold ${
                            driverMessage === "Saved."
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {driverMessage}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsApp(selectedOrder, safeSelectedItems, {
                        mode: "full",
                      })
                    }
                    className="inline-flex w-full items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-100"
                  >
                    WhatsApp Full Order
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-sm font-medium text-slate-400">
                  Payment Management
                </div>

                {!paymentTransaction ? (
                  <>
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                      No payment transaction is attached to this order.
                    </div>

                    {canMarkCashPaid ? (
                      <button
                        type="button"
                        onClick={handleMarkCashPaid}
                        disabled={paymentActionLoading}
                        className="mt-4 inline-flex w-full items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {paymentActionLoading
                          ? "Working..."
                          : "Mark as Paid (Cash)"}
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Order Payment Status
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900">
                          {selectedOrder.payment_status || "--"}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Transaction Status
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900">
                          {paymentTransaction?.status ?? "—"}
                        </div>
                      </div>
                    </div>

                    {canManageTransaction ? (
                      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <button
                          type="button"
                          onClick={handleVerifyPayment}
                          disabled={paymentActionLoading}
                          className="inline-flex flex-1 items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {paymentActionLoading ? "Working..." : "Verify Payment"}
                        </button>

                        <button
                          type="button"
                          onClick={handleRejectPayment}
                          disabled={paymentActionLoading}
                          className="inline-flex flex-1 items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {paymentActionLoading ? "Working..." : "Reject Payment"}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                        Payment actions are only available for pending transactions.
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-sm font-medium text-slate-400">
                  Financial Summary
                </div>

                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(selectedOrder.subtotal, selectedOrderCurrency)}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Delivery Fee</span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(
                      selectedOrder.delivery_fee,
                      selectedOrderCurrency
                    )}
                  </span>
                </div>

                {selectedOrder?.vat_enabled ? (
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-slate-500">
                      {selectedOrder?.vat_included_in_prices
                        ? "VAT included"
                        : selectedOrder?.vat_label || "VAT"}{" "}
                      ({Number(selectedOrder?.vat_percentage || 0)}%)
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatMoney(selectedOrder?.vat_amount, selectedOrderCurrency)}
                    </span>
                  </div>
                ) : null}

                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
                  <span className="font-semibold text-slate-700">Total</span>
                  <span className="text-xl font-extrabold text-slate-900">
                    {formatMoney(selectedOrder.total, selectedOrderCurrency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-sm font-medium text-slate-400">
                  Order Items
                </div>

                {safeSelectedItems.length === 0 ? (
                  <div className="mt-4 text-sm text-slate-500">
                    No items found for this order.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {safeSelectedItems.map((item, itemIndex) => {
                      const selectedOptionsText = renderModifiers(
                        normalizeModifiers(item)
                      );

                      return (
                        <div
                          key={item.id || `${item.item_name || item.name}-${itemIndex}`}
                          className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4"
                        >
                          <div className="font-semibold text-slate-900">
                            {item.item_name || item.name || "Item"}
                          </div>
                          <div className="mt-1 text-sm text-slate-500">
                            Quantity: {item.quantity}
                          </div>
                          <div className="mt-1 text-sm text-slate-500">
                            Price:{" "}
                            {formatMoney(
                              item.price,
                              resolveCurrencyCode(
                                item.currency,
                                selectedOrderCurrency
                              )
                            )}
                          </div>
                          <div className="mt-1 text-sm text-slate-500">
                            Subtotal:{" "}
                            {formatMoney(
                              item.subtotal ??
                                item.total_price ??
                                Number(item.price || 0) *
                                  Number(item.quantity || 1),
                              resolveCurrencyCode(
                                item.currency,
                                selectedOrderCurrency
                              )
                            )}
                          </div>

                          {selectedOptionsText ? (
                            <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-3 py-3">
                              <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                                Selected Options
                              </div>

                              <p className="mt-2 text-sm font-semibold text-slate-600">
                                {selectedOptionsText}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      Payment Audit Trail
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Owner-facing payment events and gateway history.
                    </p>
                  </div>
                </div>

                {paymentTimeline.length === 0 ? (
                  <div className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                    No payment audit events available.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {paymentTimeline.map((entry, index) => {
                      const tone = getTimelineToneClasses(entry.tone);

                      return (
                        <div key={`${entry.id}-${index}`} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <div
                              className={`mt-1 h-3 w-3 rounded-full ${tone.dot}`}
                            />
                            {index < paymentTimeline.length - 1 ? (
                              <div className="mt-2 h-full min-h-[30px] w-[2px] rounded-full bg-slate-200" />
                            ) : null}
                          </div>

                          <div
                            className={`w-full rounded-2xl border px-4 py-3 ${tone.card}`}
                          >
                            <div className={`text-sm font-black ${tone.text}`}>
                              {entry.title}
                            </div>
                            <div className="mt-1 break-words text-sm text-slate-700">
                              {entry.value || "--"}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const {
    ready: listReady,
    loading: listLoading,
    error: listLoadError,
    refreshError: listRefreshError,
    refreshing: listRefreshing,
    run: runOrdersFetch,
  } = usePageInitialFetch();
  const [orders, setOrders] = useState([]);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedItems, setSelectedItems] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [paymentActionLoading, setPaymentActionLoading] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("pending");

  const [lastUpdated, setLastUpdated] = useState(null);
  const [newOrderIds, setNewOrderIds] = useState([]);
  const [notification, setNotification] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showOnlyUnread, setShowOnlyUnread] = useState(false);

  const [deliveryAutoAssign, setDeliveryAutoAssign] = useState(false);
  const [deliveryDrivers, setDeliveryDrivers] = useState([]);
  const [driversLoading, setDriversLoading] = useState(false);

  const knownOrderIdsRef = useRef(new Set());
  const unreadOrderIdsRef = useRef(new Set());
  const ordersRef = useRef([]);
  const notificationTimeoutRef = useRef(null);
  const realtimeDebounceRef = useRef(null);
  const processingRealtimeRef = useRef(false);
  const initialLoadDoneRef = useRef(false);
  const soundCooldownRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getSettings();
        if (cancelled) return;
        setDeliveryAutoAssign(
          Boolean(s?.auto_assign_delivery_orders) &&
            !Boolean(s?.manual_assign_delivery_orders)
        );
      } catch {
        if (!cancelled) setDeliveryAutoAssign(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setDriversLoading(true);
      try {
        const { drivers } = await listRestaurantDrivers();
        if (!cancelled) setDeliveryDrivers(drivers);
      } catch {
        if (!cancelled) setDeliveryDrivers([]);
      } finally {
        if (!cancelled) setDriversLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function playSound() {
    const now = Date.now();

    if (now - soundCooldownRef.current < 1200) {
      return;
    }

    soundCooldownRef.current = now;

    const audio = new Audio(
      "https://notificationsounds.com/storage/sounds/file-sounds-1150-pristine.mp3"
    );
    audio.play().catch(() => {});
  }

  function showNotification(title, messageText) {
    setNotification({ title, message: messageText });

    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }

    notificationTimeoutRef.current = setTimeout(() => {
      setNotification(null);
    }, 4000);
  }

  function markOrdersAsUnread(orderIds) {
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return [];
    }

    const newlyAddedIds = [];

    orderIds.forEach((id) => {
      if (!unreadOrderIdsRef.current.has(id)) {
        unreadOrderIdsRef.current.add(id);
        newlyAddedIds.push(id);
      }
    });

    if (newlyAddedIds.length > 0) {
      setNewOrderIds(Array.from(unreadOrderIdsRef.current));
    }

    return newlyAddedIds;
  }

  const loadOrders = useCallback(
    async ({ silent = false, source = "poll" } = {}) => {
      await runOrdersFetch(
        async () => {
          const normalized = await getOrders();
          const incomingIds = normalized.map((order) => order.id);
          const previousIds = knownOrderIdsRef.current;

          if (!initialLoadDoneRef.current) {
            knownOrderIdsRef.current = new Set(incomingIds);
            ordersRef.current = normalized;
            setOrders(normalized);
            setLastUpdated(new Date());
            initialLoadDoneRef.current = true;
            setNewOrderIds(Array.from(unreadOrderIdsRef.current));
            return normalized;
          }

          const detectedNewIds = incomingIds.filter((id) => !previousIds.has(id));

          knownOrderIdsRef.current = new Set(incomingIds);
          ordersRef.current = normalized;
          setOrders(normalized);
          setLastUpdated(new Date());

          const newlyUnreadIds = markOrdersAsUnread(detectedNewIds);

          if (newlyUnreadIds.length > 0) {
            playSound();

            const count = newlyUnreadIds.length;
            const sourceLabel =
              source === "realtime" ? "in real time" : "just now";

            showNotification(
              "New order received",
              `${count} new order${count > 1 ? "s" : ""} arrived ${sourceLabel}.`
            );
          }
          return normalized;
        },
        { silent, fallbackMessage: "Could not load orders from API." }
      );
    },
    [runOrdersFetch]
  );

  async function openOrder(orderId) {
    try {
      setDetailsLoading(true);
      setActionError("");
      setMessage("");

      const response = await getOrderDetails(orderId);
      const order = response?.order || null;
      const items = normalizeItems(response?.items || response?.order?.items);

      if (!order) {
        throw new Error("Order details response is missing order data.");
      }

      if (unreadOrderIdsRef.current.has(orderId)) {
        unreadOrderIdsRef.current.delete(orderId);
        setNewOrderIds(Array.from(unreadOrderIdsRef.current));
      }

      setSelectedOrder(order);
      setSelectedItems(items);
      setSelectedStatus(order?.status || "pending");
    } catch (err) {
      console.error("Order details load failed:", err);
      setSelectedOrder(null);
      setSelectedItems([]);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not load order details."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  async function refreshSelectedOrderDetails(orderId) {
    const response = await getOrderDetails(orderId);
    const order = response?.order || null;
    const items = normalizeItems(response?.items || response?.order?.items);

    if (!order) {
      throw new Error("Order details response is missing order data.");
    }

    setSelectedOrder(order);
    setSelectedItems(items);
    setSelectedStatus(order?.status || "pending");

    setOrders((prev) =>
      prev.map((item) => (item.id === order.id ? order : item))
    );
  }

  async function handleStatusUpdate(overrideStatus) {
    if (!selectedOrder) return;

    const nextStatus =
      overrideStatus != null && overrideStatus !== ""
        ? String(overrideStatus)
        : selectedStatus;

    try {
      setStatusLoading(true);
      setActionError("");
      setMessage("");

      const updatedOrder = await updateOrderStatus(
        selectedOrder.id,
        nextStatus
      );

      setSelectedStatus(updatedOrder.status);
      setSelectedOrder((prev) => ({
        ...(prev || {}),
        status: updatedOrder.status,
        assigned_driver_user_id: updatedOrder.assigned_driver_user_id,
        assigned_driver_name: updatedOrder.assigned_driver_name,
        assigned_driver_phone: updatedOrder.assigned_driver_phone,
      }));

      setOrders((prev) =>
        prev.map((order) =>
          order.id === updatedOrder.id
            ? { ...order, status: updatedOrder.status }
            : order
        )
      );

      setMessage(
        `${updatedOrder.order_number || `Order #${updatedOrder.id}`} status changed to ${updatedOrder.status}.`
      );

      showNotification(
        "Order updated",
        `${
          updatedOrder.order_number || `Order #${updatedOrder.id}`
        } status changed to ${updatedOrder.status}.`
      );
    } catch (err) {
      console.error("Status update failed:", err);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not update order status."
      );
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleVerifyPayment() {
    const paymentId = selectedOrder?.payment_transaction?.id;
    const orderId = selectedOrder?.id;

    if (!paymentId || !orderId) return;

    try {
      setPaymentActionLoading(true);
      setActionError("");
      setMessage("");

      const res = await verifyPayment(paymentId);

      await refreshSelectedOrderDetails(orderId);
      await loadOrders({ silent: true, source: "manual" });

      setMessage(res?.message || "Payment verified successfully.");
      showNotification(
        "Payment verified",
        `${
          selectedOrder?.order_number || `Order #${orderId}`
        } payment verified successfully.`
      );
    } catch (err) {
      console.error("Payment verify failed:", err);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not verify payment."
      );
    } finally {
      setPaymentActionLoading(false);
    }
  }

  async function handleRejectPayment() {
    const paymentId = selectedOrder?.payment_transaction?.id;
    const orderId = selectedOrder?.id;

    if (!paymentId || !orderId) return;

    try {
      setPaymentActionLoading(true);
      setActionError("");
      setMessage("");

      const res = await rejectPayment(paymentId);

      await refreshSelectedOrderDetails(orderId);
      await loadOrders({ silent: true, source: "manual" });

      setMessage(res?.message || "Payment rejected successfully.");
      showNotification(
        "Payment rejected",
        `${
          selectedOrder?.order_number || `Order #${orderId}`
        } payment rejected successfully.`
      );
    } catch (err) {
      console.error("Payment reject failed:", err);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not reject payment."
      );
    } finally {
      setPaymentActionLoading(false);
    }
  }

  async function handleMarkCashPaid() {
    const orderId = selectedOrder?.id;

    if (!orderId) return;

    try {
      setPaymentActionLoading(true);
      setActionError("");
      setMessage("");

      const res = await api.post(`/orders/${orderId}/mark-paid`);

      await refreshSelectedOrderDetails(orderId);
      await loadOrders({ silent: true, source: "manual" });

      setMessage(res?.data?.message || "Cash payment marked as paid.");
      showNotification(
        "Payment updated",
        `${
          selectedOrder?.order_number || `Order #${orderId}`
        } marked as paid successfully.`
      );
    } catch (err) {
      console.error("Mark cash paid failed:", err);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not mark cash payment as paid."
      );
    } finally {
      setPaymentActionLoading(false);
    }
  }

  function closeModal() {
    setSelectedOrder(null);
    setSelectedItems([]);
    setSelectedStatus("pending");
    setMessage("");
    setActionError("");
  }

  const filteredOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const sorted = [...orders].sort((a, b) => {
      const aNew = newOrderIds.includes(a.id) ? 1 : 0;
      const bNew = newOrderIds.includes(b.id) ? 1 : 0;

      if (aNew !== bNew) return bNew - aNew;

      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

    return sorted.filter((order) => {
      const matchesUnread = showOnlyUnread
        ? newOrderIds.includes(order.id)
        : true;

      const orderStatus = String(order.status || "").toLowerCase();
      const matchesStatus =
        statusFilter === "all" ? true : orderStatus === statusFilter;

      if (!query) {
        return matchesUnread && matchesStatus;
      }

      const orderNumber = String(order.order_number || "").toLowerCase();
      const customerName = String(order.customer_name || "").toLowerCase();
      const customerPhone = String(order.customer_phone || "").toLowerCase();
      const paymentReference = String(
        order.payment_reference || order.payment_transaction?.reference || ""
      ).toLowerCase();

      const matchesSearch =
        orderNumber.includes(query) ||
        customerName.includes(query) ||
        customerPhone.includes(query) ||
        paymentReference.includes(query);

      return matchesUnread && matchesStatus && matchesSearch;
    });
  }, [orders, searchTerm, statusFilter, showOnlyUnread, newOrderIds]);

  const kpis = useMemo(() => {
    const unreadCount = newOrderIds.length;
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (order) => String(order.status || "").toLowerCase() === "pending"
    ).length;

    const activeOrders = orders.filter((order) =>
      [
        "confirmed",
        "preparing",
        "ready",
        "ready_for_delivery",
        "out_for_delivery",
      ].includes(String(order.status || "").toLowerCase())
    ).length;

    const completedOrders = orders.filter((order) =>
      ["completed", "delivered"].includes(
        String(order.status || "").toLowerCase()
      )
    ).length;

    const paidOrders = orders.filter((order) => {
      const status = normalizeStatus(getEffectivePaymentStatus(order));
      return status === "paid" || status === "verified";
    }).length;

    return {
      unreadCount,
      totalOrders,
      pendingOrders,
      activeOrders,
      completedOrders,
      paidOrders,
    };
  }, [orders, newOrderIds]);

  useEffect(() => {
    loadOrders({ source: "initial" });

    const interval = setInterval(() => {
      loadOrders({ silent: true, source: "poll" });
    }, 5000);

    const restaurantId = getStoredRestaurantId();
    let echo = null;
    let listeningChannel = null;

    if (restaurantId) {
      echo = getEcho();
      listeningChannel = `restaurant.${restaurantId}`;

      echo
        .private(listeningChannel)
        .listen(".order.created", () => {
          if (processingRealtimeRef.current) {
            return;
          }

          processingRealtimeRef.current = true;

          if (realtimeDebounceRef.current) {
            clearTimeout(realtimeDebounceRef.current);
          }

          realtimeDebounceRef.current = setTimeout(async () => {
            await loadOrders({ silent: true, source: "realtime" });
            processingRealtimeRef.current = false;
          }, 250);
        })
        .listen(".order.updated", (event) => {
          let insertedOrderId = null;
          const currentOrders = ordersRef.current;
          const existingIndex = currentOrders.findIndex((order) => {
            const matchesId =
              event.id !== undefined && Number(order.id) === Number(event.id);
            const matchesNumber =
              event.order_number &&
              String(order.order_number || "") === String(event.order_number);

            return matchesId || matchesNumber;
          });

          if (existingIndex >= 0) {
            const nextOrders = currentOrders.map((order, index) =>
              index === existingIndex ? patchOrderSummary(order, event) : order
            );

            ordersRef.current = nextOrders;
            setOrders(nextOrders);
          } else {
            const realtimeOrder = buildRealtimeOrderSummary(event);

            if (realtimeOrder) {
              insertedOrderId = realtimeOrder.id;
              const nextOrders = sortOrdersNewestFirst([
                realtimeOrder,
                ...currentOrders,
              ]);

              ordersRef.current = nextOrders;
              setOrders(nextOrders);
            }
          }

          setLastUpdated(new Date());

          if (insertedOrderId) {
            knownOrderIdsRef.current.add(insertedOrderId);

            const newlyUnreadIds = markOrdersAsUnread([insertedOrderId]);

            if (newlyUnreadIds.length > 0) {
              playSound();

              showNotification(
                "New order received",
                `Order #${
                  event.order_number || insertedOrderId
                } arrived in real time.`
              );

              return;
            }
          }

          setSelectedOrder((prev) =>
            prev &&
            ((event.id !== undefined && Number(prev.id) === Number(event.id)) ||
              (event.order_number &&
                String(prev.order_number || "") === String(event.order_number)))
              ? patchOrderSummary(prev, event)
              : prev
          );

          showNotification(
            `Order #${event.order_number || event.id} updated`,
            `Status changed to ${event.status || "updated"} · Payment ${
              event.payment_status || "updated"
            }.`
          );
        });
    }

    return () => {
      clearInterval(interval);

      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }

      if (realtimeDebounceRef.current) {
        clearTimeout(realtimeDebounceRef.current);
      }

      if (echo && listeningChannel) {
        echo.leave(`private-${listeningChannel}`);
      }
    };
  }, [loadOrders]);

  if (listLoading) {
    return (
      <PageLoadingPanel title="Orders" message="Loading orders…" />
    );
  }

  if (!listReady) {
    return (
      <div className="space-y-6">
        <PageErrorPanel
          title="Unable to load orders"
          message={listLoadError}
          onRetry={() => void loadOrders({ source: "initial" })}
          retryLabel="Try again"
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <NotificationToast
        notification={notification}
        onClose={() => setNotification(null)}
      />

      <PageRefreshErrorBanner message={listRefreshError} />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
              Orders Center
            </p>

            <div className="mt-2 flex items-center gap-3">
              <h1 className="text-3xl font-extrabold text-slate-900">Orders</h1>

              {kpis.unreadCount > 0 ? (
                <span className="rounded-full bg-red-500 px-2.5 py-1 text-xs font-bold text-white">
                  {kpis.unreadCount}
                </span>
              ) : null}
            </div>

            <p className="mt-2 text-sm text-slate-500">
              Manage, inspect, and track live restaurant orders with payment
              visibility.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 lg:items-end">
            <button
              onClick={() => loadOrders({ silent: true, source: "manual" })}
              disabled={listRefreshing}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {listRefreshing ? "Refreshing..." : "Refresh Orders"}
            </button>

            <div className="text-xs text-slate-500">
              Auto-refresh every 5s · Last update:{" "}
              {lastUpdated ? formatDate(lastUpdated) : "--"}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Orders
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {kpis.totalOrders}
          </div>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-red-500">
            New Alerts
          </div>
          <div className="mt-3 text-3xl font-extrabold text-[var(--color-primary)]">
            {kpis.unreadCount}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Pending
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {kpis.pendingOrders}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {kpis.activeOrders}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Completed
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {kpis.completedOrders}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Paid
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {kpis.paidOrders}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by order number, customer name, phone, or payment reference"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
          >
            <option value="all">all</option>
            <option value="pending">pending</option>
            <option value="confirmed">confirmed</option>
            <option value="preparing">preparing</option>
            <option value="ready">ready</option>
            <option value="ready_for_delivery">ready for delivery</option>
            <option value="out_for_delivery">out for delivery</option>
            <option value="delivered">delivered</option>
            <option value="completed">completed</option>
            <option value="cancelled">cancelled</option>
          </select>

          <select
            value={showOnlyUnread ? "unread" : "all"}
            onChange={(e) => setShowOnlyUnread(e.target.value === "unread")}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
          >
            <option value="all">all orders</option>
            <option value="unread">only new alerts</option>
          </select>
        </div>
      </div>

      {message ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      ) : null}

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 shadow-sm">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 ${
                newOrderIds.includes(order.id)
                  ? "border-red-300 ring-2 ring-red-100 bg-red-50/40"
                  : "border-slate-200"
              }`}
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-lg font-bold text-slate-900">
                      {order.order_number || `Order #${order.id}`}
                    </div>

                    {newOrderIds.includes(order.id) ? (
                      <span className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                        New
                      </span>
                    ) : null}

                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {order.status || "pending"}
                    </span>

                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getPaymentBadgeClass(
                        getEffectivePaymentStatus(order)
                      )}`}
                    >
                      Payment: {getEffectivePaymentStatus(order) || "--"}
                    </span>

                    {hasPaymentStatusMismatch(order) ? (
                      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                        Status mismatch
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2 text-sm font-medium text-slate-700">
                    {order.customer_name || "Guest"}
                  </div>

                  <div className="mt-1 text-xs text-slate-400">
                    {order.customer_phone || "--"} ·{" "}
                    {order.delivery_type || "--"} ·{" "}
                    {formatDate(order.created_at)}
                  </div>
                  {driverAssignmentSummaryLine(order) ? (
                    <div className="mt-1 text-xs font-semibold text-amber-800">
                      {driverAssignmentSummaryLine(order)}
                    </div>
                  ) : null}

                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                      Method: {order.payment_method || "--"}
                    </span>

                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                      Ref:{" "}
                      {order.payment_reference ||
                        order.payment_transaction?.reference ||
                        "--"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 xl:items-end">
                  <div className="text-lg font-bold text-slate-900">
                    {formatMoney(order.total, getOrderCurrency(order))}
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto">
                    <button
                      type="button"
                      onClick={() => openOrder(order.id)}
                      className="inline-flex min-w-[150px] items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                    >
                      👁 View Order
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openWhatsApp(order, normalizeItems(order.items), {
                          mode: "full",
                        })
                      }
                      className="inline-flex min-w-[130px] items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--color-primary)] hover:text-[var(--color-secondary)]"
                    >
                      💬 WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <OrderDetailsModal
        selectedOrder={selectedOrder}
        selectedItems={selectedItems}
        detailsLoading={detailsLoading}
        closeModal={closeModal}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        handleStatusUpdate={handleStatusUpdate}
        statusLoading={statusLoading}
        paymentActionLoading={paymentActionLoading}
        handleVerifyPayment={handleVerifyPayment}
        handleRejectPayment={handleRejectPayment}
        handleMarkCashPaid={handleMarkCashPaid}
        refreshOrderDetails={refreshSelectedOrderDetails}
        deliveryAutoAssign={deliveryAutoAssign}
        deliveryDrivers={deliveryDrivers}
        driversLoading={driversLoading}
      />
    </div>
  );
}

