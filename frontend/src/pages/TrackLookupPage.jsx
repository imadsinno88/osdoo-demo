import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { lookupOrdersByPhone } from "../services/publicOrderService";
import CustomerMobileShell from "../layouts/CustomerMobileShell";

function formatDateTime(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function statusTone(status) {
  const value = String(status || "").toLowerCase().trim();
  if (["completed", "delivered", "paid", "verified"].includes(value)) {
    return "bg-emerald-100 text-emerald-700 border-emerald-200";
  }
  if (["cancelled", "canceled", "failed", "rejected"].includes(value)) {
    return "bg-red-100 text-red-700 border-red-200";
  }
  if (["pending", "preparing", "accepted", "ready_for_delivery", "out_for_delivery"].includes(value)) {
    return "bg-amber-100 text-amber-700 border-amber-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
}

export default function TrackLookupPage() {
  const navigate = useNavigate();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [orderLast4, setOrderLast4] = useState("");
  const [orders, setOrders] = useState([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [didLookup, setDidLookup] = useState(false);

  const normalizedOrderNumber = useMemo(
    () => String(orderNumber || "").trim(),
    [orderNumber]
  );

  const handleOrderTrack = (event) => {
    event.preventDefault();
    if (!normalizedOrderNumber) return;
    navigate(`/track-order/${encodeURIComponent(normalizedOrderNumber)}`);
  };

  const handlePhoneLookup = async (event) => {
    event.preventDefault();
    const value = String(phone || "").trim();
    const last4Raw = String(orderLast4 || "")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase();
    if (!value) {
      setLookupError("Please enter a phone number.");
      setOrders([]);
      setDidLookup(true);
      return;
    }
    if (last4Raw.length !== 4) {
      setLookupError(
        "Enter the last 4 characters of your order number (letters or digits)."
      );
      setOrders([]);
      setDidLookup(true);
      return;
    }

    setLookupLoading(true);
    setLookupError("");

    try {
      const response = await lookupOrdersByPhone(value, last4Raw);
      setOrders(response.orders || []);
      setLookupError("");
      setDidLookup(true);
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Unable to look up orders right now. Please try again.";
      setLookupError(message);
      setOrders([]);
      setDidLookup(true);
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <CustomerMobileShell showLocationLabel={false}>
      <div className="px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-3xl pb-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.08)] sm:p-6">
          <div className="mb-7">
            <p className="text-xs font-bold tracking-[0.14em] text-[var(--color-primary)]">
              Public Tracking
            </p>
            <h1 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
              Track your order
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
              Enter your order number directly or find recent active orders by phone.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5">
            <form
              onSubmit={handleOrderTrack}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Method 1
              </p>
              <h2 className="mt-1 text-lg font-black text-slate-900">
                Track by order number
              </h2>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(event) => setOrderNumber(event.target.value)}
                  placeholder="Enter order number"
                  className="customer-input"
                />
                <button
                  type="submit"
                  disabled={!normalizedOrderNumber}
                  className="customer-btn customer-btn--primary"
                >
                  Track order
                </button>
              </div>
            </form>

            <form
              onSubmit={handlePhoneLookup}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Method 2
              </p>
              <h2 className="mt-1 text-lg font-black text-slate-900">
                Find by phone + order ending
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                For security, enter the phone on the order and the last four
                letters or digits of the order number (ignore dashes and spaces).
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-col">
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Phone number on the order"
                  className="customer-input"
                />
                <input
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  value={orderLast4}
                  onChange={(event) =>
                    setOrderLast4(
                      String(event.target.value || "")
                        .replace(/[^A-Za-z0-9]/g, "")
                        .slice(0, 4)
                    )
                  }
                  placeholder="Last 4 of order # (e.g. X7K2)"
                  className="customer-input"
                  maxLength={4}
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="customer-btn customer-btn--secondary w-full sm:w-auto"
                >
                  {lookupLoading ? "Searching..." : "Search"}
                </button>
              </div>
              {lookupError ? (
                <p className="mt-3 text-sm font-semibold text-[var(--color-primary)]">{lookupError}</p>
              ) : null}
            </form>
          </div>

          {didLookup ? (
            <div className="mt-6">
              {orders.length > 0 ? (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.order_number}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-black text-slate-900">
                            #{order.order_number}
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            {order.business_name || "Business"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatDateTime(order.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-wrap justify-end gap-2">
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${statusTone(
                              order.status
                            )}`}
                          >
                            {String(order.status || "pending").replaceAll("_", " ")}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <Link
                          to={`/track-order/${encodeURIComponent(order.order_number)}`}
                          className="customer-btn customer-btn--primary min-h-[2.35rem]"
                        >
                          View tracking
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : !lookupError ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm font-medium text-slate-600">
                  No active orders found for this phone number.
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
    </CustomerMobileShell>
  );
}

