import { useEffect, useMemo, useRef, useState } from "react";
import {
  getPayments,
  getPaymentDetails,
  verifyPayment,
  rejectPayment,
  refundPayment,
  voidPayment,
  retryPayment,
  exportPaymentsCsv,
} from "../../services/paymentService";
import { getEcho } from "../../services/realtime";
import { getStoredRestaurant, getStoredUser } from "../../utils/authStorage";

function formatMoney(value, currency = "USD") {
  return `${currency} ${Number(value || 0).toFixed(2)}`;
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

function getEffectivePaymentStatus(payment) {
  if (
    payment?.status != null &&
    String(payment.status).trim() !== ""
  ) {
    return payment.status;
  }
  return payment?.order_payment_status;
}

function getStatusBadge(status) {
  const value = normalizeStatus(status);

  if (value === "verified") {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }

  if (value === "pending") {
    return "bg-amber-100 text-amber-700 border border-amber-200";
  }

  if (value === "rejected") {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  if (value === "failed") {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  if (value === "refunded") {
    return "bg-blue-100 text-blue-700 border border-blue-200";
  }

  if (value === "voided") {
    return "bg-cyan-100 text-cyan-700 border border-cyan-200";
  }

  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function getPaymentStatusBadge(status) {
  const value = normalizeStatus(status);

  if (value === "paid" || value === "verified") {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }

  if (value === "pending") {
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

function DiagnosticsBlock({ title, data }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
        {title}
      </div>
      <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-white p-3 text-xs text-slate-700">
        {data ? JSON.stringify(data, null, 2) : "No data"}
      </pre>
    </div>
  );
}

function NotificationToast({ notification, onClose }) {
  if (!notification) return null;

  return (
    <div className="fixed right-4 top-4 z-[70] w-full max-w-sm">
      <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-2xl">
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

function PaymentDetailsModal({ payment, loading, onClose }) {
  if (!payment && !loading) return null;

  const diagnostics = payment?.diagnostics || {};
  const effectivePaymentStatus = getEffectivePaymentStatus(payment);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-[32px] border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
              Payment Details
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
              {payment?.order_number || "Loading payment..."}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Full payment information, reconciliation, and diagnostics.
            </p>
          </div>

          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
          >
            Close
          </button>
        </div>

        {loading ? (
          <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-6 text-slate-500 shadow-sm">
            Loading payment details...
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[0.95fr_1.05fr]">
            <div className="space-y-4">
              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap gap-2">
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadge(payment?.status)}`}>
                    Transaction: {payment?.status || "--"}
                  </span>
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getPaymentStatusBadge(effectivePaymentStatus)}`}>
                    Payment: {effectivePaymentStatus || "--"}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Order Number
                    </p>
                    <p className="mt-1 text-lg font-black text-slate-900">
                      {payment?.order_number || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Customer
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {payment?.customer_name || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Phone
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {payment?.customer_phone || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Amount
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatMoney(payment?.amount, payment?.currency)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Provider
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {payment?.provider || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Method
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {payment?.payment_method || "--"}
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Reference
                    </p>
                    <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                      {payment?.reference || "--"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Verified At
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(payment?.verified_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                      Created At
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(payment?.created_at)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-black text-slate-900">
                  Diagnostics Summary
                </h3>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                      Duplicate callbacks
                    </div>
                    <div className="mt-1 text-lg font-black text-slate-900">
                      {diagnostics?.duplicate_callback_count ?? 0}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                      Raw Error
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-700">
                      {diagnostics?.raw_error || "No error"}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                      Last callback
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(diagnostics?.last_callback_received_at)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                      Last status check
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(diagnostics?.last_status_checked_at)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <DiagnosticsBlock title="Session Response" data={diagnostics?.session_response} />
              <DiagnosticsBlock title="Gateway Status Response" data={diagnostics?.status_response} />
              <DiagnosticsBlock title="Callback Payload" data={diagnostics?.callback_payload} />
              <DiagnosticsBlock title="Retry History" data={diagnostics?.retry_history} />
              <DiagnosticsBlock title="Last Retry Response" data={diagnostics?.last_retry_response} />
              <DiagnosticsBlock title="Refund Request" data={diagnostics?.refund_request} />
              <DiagnosticsBlock title="Void Request" data={diagnostics?.void_request} />
              <DiagnosticsBlock title="Callback History" data={diagnostics?.callback_history} />
              <DiagnosticsBlock title="Status History" data={diagnostics?.status_history} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);

  const [notification, setNotification] = useState(null);

  const previousPaymentsRef = useRef(new Map());
  const notificationTimeoutRef = useRef(null);
  const realtimeDebounceRef = useRef(null);
  const selectedPaymentRef = useRef(null);

  useEffect(() => {
    selectedPaymentRef.current = selectedPayment;
  }, [selectedPayment]);

  function showNotification(title, messageText) {
    setNotification({ title, message: messageText });

    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }

    notificationTimeoutRef.current = setTimeout(() => {
      setNotification(null);
    }, 4000);
  }

  async function loadPayments({ silent = false } = {}) {
    try {
      if (!silent) {
        setLoading(true);
      }

      setError("");

      const data = await getPayments();
      const incoming = Array.isArray(data?.transactions) ? data.transactions : [];
      const incomingSummary = data?.summary || {};

      const prevMap = previousPaymentsRef.current;
      const nextMap = new Map();

      incoming.forEach((payment) => {
        nextMap.set(payment.id, payment);

        const prev = prevMap.get(payment.id);

        if (!prev) {
          showNotification(
            "New payment event",
            `${payment.order_number || `Payment #${payment.id}`} appeared in payments center.`
          );
          return;
        }

        if (
          normalizeStatus(prev.order_payment_status) !==
          normalizeStatus(payment.order_payment_status)
        ) {
          showNotification(
            "Payment status changed",
            `${payment.order_number || `Payment #${payment.id}`} is now ${getEffectivePaymentStatus(payment) || "updated"}.`
          );
          return;
        }

        if (normalizeStatus(prev.status) !== normalizeStatus(payment.status)) {
          showNotification(
            "Transaction updated",
            `${payment.order_number || `Payment #${payment.id}`} transaction is now ${payment.status || "updated"}.`
          );
        }
      });

      previousPaymentsRef.current = nextMap;
      setPayments(incoming);
      setSummary(incomingSummary);
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load payments."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPayments();

    const interval = setInterval(() => {
      loadPayments({ silent: true });
    }, 8000);

    const restaurantId = getStoredRestaurantId();
    let echo = null;
    let listeningChannel = null;

    if (restaurantId) {
      echo = getEcho();
      listeningChannel = `restaurant.${restaurantId}`;

      echo.private(listeningChannel).listen(".order.updated", (event) => {
        if (realtimeDebounceRef.current) {
          clearTimeout(realtimeDebounceRef.current);
        }

        realtimeDebounceRef.current = setTimeout(async () => {
          await loadPayments({ silent: true });

          const selected = selectedPaymentRef.current;
          const matchesSelected =
            selected &&
            ((event.id !== undefined &&
              Number(selected.order_id) === Number(event.id)) ||
              (event.order_number &&
                String(selected.order_number || "") ===
                  String(event.order_number)));

          if (matchesSelected) {
            try {
              const data = await getPaymentDetails(selected.id);
              if (selectedPaymentRef.current?.id === selected.id) {
                setSelectedPayment(data?.transaction || null);
              }
            } catch (err) {
              console.error(err);
              setError(
                err?.response?.data?.message ||
                  err?.message ||
                  "Failed to refresh payment details."
              );
            }
          }
        }, 250);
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
  }, []);

  async function handleViewDetails(paymentId) {
    try {
      setDetailsLoading(true);
      const data = await getPaymentDetails(paymentId);
      setSelectedPayment(data?.transaction || null);
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load payment details."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  function handleCloseDetails() {
    setSelectedPayment(null);
    setDetailsLoading(false);
  }

  async function handleExportCsv() {
    try {
      setError("");
      const blob = await exportPaymentsCsv();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `payments-reconciliation-${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setMessage("CSV export downloaded successfully.");
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to export CSV."
      );
    }
  }

  async function handleVerify(id) {
    try {
      setActionLoadingId(id);
      setMessage("");
      setError("");

      const res = await verifyPayment(id);
      setMessage(res?.message || "Payment verified successfully.");
      await loadPayments();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to verify payment."
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleReject(id) {
    try {
      setActionLoadingId(id);
      setMessage("");
      setError("");

      const res = await rejectPayment(id);
      setMessage(res?.message || "Payment rejected successfully.");
      await loadPayments();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to reject payment."
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleRefund(payment) {
    const amount = window.prompt(
      `Enter refund amount for ${payment.order_number || "payment"}:`,
      String(payment.amount || "")
    );

    if (!amount) return;

    try {
      setActionLoadingId(payment.id);
      setMessage("");
      setError("");

      const res = await refundPayment(payment.id, amount);
      setMessage(res?.message || "Refund request sent successfully.");
      await loadPayments();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to send refund request."
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleVoid(payment) {
    const confirmVoid = window.confirm(
      `Are you sure you want to void ${payment.order_number || "this payment"}?`
    );

    if (!confirmVoid) return;

    try {
      setActionLoadingId(payment.id);
      setMessage("");
      setError("");

      const res = await voidPayment(payment.id);
      setMessage(res?.message || "Void request sent successfully.");
      await loadPayments();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to send void request."
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleRetry(payment) {
    const confirmRetry = window.confirm(
      `Retry failed payment for ${payment.order_number || "this payment"}?`
    );

    if (!confirmRetry) return;

    try {
      setActionLoadingId(payment.id);
      setMessage("");
      setError("");

      const res = await retryPayment(payment.id);
      setMessage(res?.message || "Retry request sent successfully.");
      await loadPayments();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message || err?.message || "Failed to retry payment."
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return payments.filter((payment) => {
      const matchesMethod =
        methodFilter === "all"
          ? true
          : String(payment.payment_method || "").toLowerCase() === methodFilter;

      const matchesStatus =
        statusFilter === "all"
          ? true
          : normalizeStatus(payment.status) === normalizeStatus(statusFilter);

      if (!query) {
        return matchesMethod && matchesStatus;
      }

      const orderNumber = String(payment.order_number || "").toLowerCase();
      const customerName = String(payment.customer_name || "").toLowerCase();
      const customerPhone = String(payment.customer_phone || "").toLowerCase();
      const reference = String(payment.reference || "").toLowerCase();

      return (
        matchesMethod &&
        matchesStatus &&
        (orderNumber.includes(query) ||
          customerName.includes(query) ||
          customerPhone.includes(query) ||
          reference.includes(query))
      );
    });
  }, [payments, search, methodFilter, statusFilter]);

  const hasNoPayments = !loading && payments.length === 0;

  return (
    <div className="space-y-8">
      <NotificationToast
        notification={notification}
        onClose={() => setNotification(null)}
      />

      <PaymentDetailsModal
        payment={selectedPayment}
        loading={detailsLoading}
        onClose={handleCloseDetails}
      />

      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
              Payments Center
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Payments
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review, reconcile, retry failed payments, and diagnose gateway activity.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleExportCsv}
              disabled={hasNoPayments}
              className={`inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold shadow-sm transition ${
                hasNoPayments
                  ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                  : "border border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5"
              }`}
            >
              Export CSV
            </button>

            <button
              onClick={() => loadPayments()}
              className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
            >
              Refresh Payments
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-7">
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {summary?.total ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Paid
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {summary?.paid ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-cyan-200 bg-gradient-to-br from-cyan-50 to-blue-50 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
            Verified
          </div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">
            {summary?.verified ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Pending
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {summary?.pending ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-red-200 bg-gradient-to-br from-red-50 to-rose-50 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-red-500">
            Failed
          </div>
          <div className="mt-3 text-3xl font-extrabold text-red-600">
            {summary?.failed ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">
            Retryable
          </div>
          <div className="mt-3 text-3xl font-extrabold text-violet-600">
            {summary?.retryable ?? 0}
          </div>
        </div>

        <div className="rounded-[28px] border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Verification Rate
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900">
            {summary?.verification_rate ?? 0}%
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Paid Amount: {formatMoney(summary?.paid_amount ?? 0)}
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order, customer, phone, or reference"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
          />

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
          >
            <option value="all">all methods</option>
            <option value="cash">cash</option>
            <option value="whish_money">whish money</option>
            <option value="card">card</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
          >
            <option value="all">all statuses</option>
            <option value="verified">verified</option>
            <option value="pending">pending</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
      </div>

      {message ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-slate-500 shadow-sm">
          Loading payments...
        </div>
      ) : hasNoPayments ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-2xl">
            💳
          </div>
          <h3 className="mt-4 text-xl font-black text-slate-900">
            No payments yet
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Payment activity will appear here once customers place orders and use your enabled payment methods.
          </p>
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-10 text-center text-slate-500 shadow-sm">
          No payments match your filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPayments.map((payment) => {
            const refundStatus = payment?.meta?.refund_status || "";
            const voidStatus = payment?.meta?.void_status || "";
            const isBusy = actionLoadingId === payment.id;
            const effectivePaymentStatus = getEffectivePaymentStatus(payment);

            return (
              <div
                key={payment.id}
                className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]"
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-lg font-black text-slate-900">
                        {payment.order_number || `Payment #${payment.id}`}
                      </div>

                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadge(
                          payment.status
                        )}`}
                      >
                        {payment.status || "pending"}
                      </span>

                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getPaymentStatusBadge(
                          effectivePaymentStatus
                        )}`}
                      >
                        {effectivePaymentStatus || "pending"}
                      </span>
                    </div>

                    <div className="text-sm font-medium text-slate-700">
                      {payment.customer_name || "Guest"}
                    </div>

                    <div className="text-xs text-slate-400">
                      {payment.customer_phone || "--"} · {payment.payment_method || "--"} ·{" "}
                      {payment.provider || "--"} · {formatDate(payment.created_at)}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Amount
                        </div>
                        <div className="mt-1 font-black text-slate-900">
                          {formatMoney(payment.amount, payment.currency)}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Reference
                        </div>
                        <div className="mt-1 break-all font-semibold text-slate-900">
                          {payment.reference || "--"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {refundStatus ? (
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                          Refund: {refundStatus}
                        </span>
                      ) : null}

                      {voidStatus ? (
                        <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">
                          Void: {voidStatus}
                        </span>
                      ) : null}

                      {payment.can_retry ? (
                        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
                          Retry Available
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:flex-col">
                    <button
                      type="button"
                      onClick={() => handleViewDetails(payment.id)}
                      className="inline-flex min-w-[160px] items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:-translate-y-0.5"
                    >
                      View Details
                    </button>

                    {normalizeStatus(payment.status) === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleVerify(payment.id)}
                          disabled={isBusy}
                          className="inline-flex min-w-[160px] items-center justify-center rounded-2xl bg-[#14B8A6] px-4 py-2.5 text-sm font-extrabold text-white shadow transition hover:-translate-y-0.5 hover:bg-[#0f9f90] disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {isBusy ? "Working..." : "Verify"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleReject(payment.id)}
                          disabled={isBusy}
                          className="inline-flex min-w-[160px] items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:-translate-y-0.5 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {isBusy ? "Working..." : "Reject"}
                        </button>
                      </>
                    ) : null}

                    {payment.can_retry ? (
                      <button
                        type="button"
                        onClick={() => handleRetry(payment)}
                        disabled={isBusy}
                        className="inline-flex min-w-[160px] items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-bold text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {isBusy ? "Working..." : "Retry Payment"}
                      </button>
                    ) : null}

                    {payment.can_refund ? (
                      <button
                        type="button"
                        onClick={() => handleRefund(payment)}
                        disabled={isBusy}
                        className="inline-flex min-w-[160px] items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {isBusy ? "Working..." : "Refund"}
                      </button>
                    ) : null}

                    {payment.can_void ? (
                      <button
                        type="button"
                        onClick={() => handleVoid(payment)}
                        disabled={isBusy}
                        className="inline-flex min-w-[160px] items-center justify-center rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-bold text-cyan-700 transition hover:-translate-y-0.5 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {isBusy ? "Working..." : "Void"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
