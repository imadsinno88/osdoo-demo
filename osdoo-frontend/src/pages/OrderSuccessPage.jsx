import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  getPaymentStatus,
  submitPaymentProof,
} from "../services/paymentService";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function normalizeStatus(value) {
  return String(value || "").toLowerCase().trim();
}

function hasPaymentTransaction(payment) {
  const id = payment?.transaction_id;
  return id !== null && id !== undefined && String(id).trim() !== "";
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

function getCardPaymentInfo(status, loading) {
  const value = normalizeStatus(status);

  if (loading) {
    return {
      panelClass: "border-slate-200 bg-white",
      eyebrowClass: "text-slate-500",
      title: "Checking payment status",
      message: "We are confirming the latest card payment result.",
    };
  }

  if (value === "paid" || value === "verified") {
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
      message: "Payment failed. You can track your order or contact the restaurant for the next step.",
    };
  }

  return {
    panelClass: "border-slate-200 bg-white",
    eyebrowClass: "text-slate-500",
    title: "Payment status unavailable",
    message: "Payment status is not available yet. Use tracking for the latest update.",
  };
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

function buildWhatsAppLink(phone, orderNumber, restaurantName) {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return null;

  const text = `Hello ${restaurantName || "Restaurant"}, I placed an order${
    orderNumber ? ` #${orderNumber}` : ""
  } and I would like to follow up.`;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export default function OrderSuccessPage() {
  const { slug } = useParams();
  const location = useLocation();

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

  const orderNumber =
    state.orderNumber ||
    resolvedOrder?.order_number ||
    stateOrder?.order_number ||
    queryOrderId ||
    null;

  const restaurantName =
    resolvedRestaurant?.name ||
    stateRestaurantName ||
    resolvedOrder?.restaurant_name ||
    "Restaurant";

  const paymentInstructions =
    resolvedPaymentInstructions || statePaymentInstructions || null;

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

    return buildWhatsAppLink(phone, orderNumber, restaurantName);
  }, [resolvedRestaurant, paymentInstructions, orderNumber, restaurantName]);

  const cardPaymentInfo = useMemo(
    () => getCardPaymentInfo(cardPaymentStatus, statusLoading),
    [cardPaymentStatus, statusLoading]
  );

  useEffect(() => {
    async function loadReturnStatus() {
      if (!orderNumber) return;

      try {
        setStatusLoading(true);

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
      } catch (err) {
        console.error("Failed to load return payment status:", err);
      } finally {
        setStatusLoading(false);
      }
    }

    loadReturnStatus();
  }, [orderNumber]);

  async function handleSubmitProof(e) {
    e.preventDefault();

    if (!orderNumber) {
      setError("Order number is missing.");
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <div className="bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_45%),linear-gradient(135deg,#0F172A,#111827)] px-6 py-8 text-white">
            <p className="text-xs font-black uppercase tracking-[0.28em] text-teal-200/90">
              Order Confirmed
            </p>
            <h1 className="mt-2 text-3xl font-black">
              Thank you for your order
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              Your order has been sent successfully to {restaurantName}.
            </p>
          </div>

          <div className="space-y-6 px-6 py-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Order Number
                </div>
                <div className="mt-1 text-lg font-black text-slate-900">
                  {orderNumber || "--"}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Payment Method
                </div>
                <div className="mt-1 text-lg font-black capitalize text-slate-900">
                  {effectivePaymentMethod}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Total
                </div>
                <div className="mt-1 text-lg font-black text-slate-900">
                  {formatMoney(effectiveTotal)}
                </div>
              </div>
            </div>

            {isWhishMoney ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr,1.1fr]">
                <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-teal-600">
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

                  <div className="mt-5 rounded-[22px] border border-teal-200 bg-teal-50 px-4 py-4 text-sm font-semibold text-teal-800">
                    {paymentInstructions?.instructions ||
                      "Please complete the payment using the provided payment details, then upload your proof below for review."}
                  </div>
                </div>

                <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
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
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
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
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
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
                          : "bg-[#14B8A6] hover:-translate-y-0.5 hover:bg-[#0f9f90]"
                      }`}
                    >
                      {submitting ? "Submitting..." : "Submit Payment Proof"}
                    </button>
                  </form>
                </div>
              </div>
            ) : isCard ? (
              <div className={`rounded-[28px] border p-5 ${cardPaymentInfo.panelClass}`}>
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
              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
                <div className="rounded-[22px] border border-green-200 bg-green-50 px-4 py-4 text-sm font-semibold text-green-700">
                  Your order was placed successfully. No payment proof is required
                  for this payment method.
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {orderNumber ? (
                <Link
                  to={`/track-order/${orderNumber}`}
                  className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  Track Order
                </Link>
              ) : null}

              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-extrabold text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100"
                >
                  WhatsApp Restaurant
                </a>
              ) : null}

              <Link
                to={slug ? `/menu/${slug}` : "/"}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              >
                Back to Menu
              </Link>
            </div>

            {resolvedCustomer || resolvedDiagnostics ? (
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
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
