import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";

function normalizeStatus(value) {
  return String(value || "").toLowerCase().trim();
}

function getStatusBadgeClass(status) {
  const value = normalizeStatus(status);

  if (value === "pending" || value === "unpaid") {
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
  if (["completed", "delivered", "paid", "verified"].includes(value)) {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }
  if (["failed", "rejected", "cancelled", "canceled"].includes(value)) {
    return "bg-red-100 text-red-700 border border-red-200";
  }

  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function formatDate(value) {
  if (!value) return "--";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function formatOrderTotal(order, fallbackCurrency) {
  const currency = resolveCurrencyCode(
    order?.currency,
    order?.payment_transaction?.currency,
    fallbackCurrency
  );
  return formatCurrency(Number(order?.total || 0), currency);
}

export default function OrderListPanel({
  title,
  subtitle,
  orders = [],
  loading = false,
  error = "",
  emptyText = "No orders found.",
  fallbackCurrency = "USD",
}) {
  const safeOrders = Array.isArray(orders) ? orders : [];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
        {subtitle ? <p className="text-sm text-slate-500">{subtitle}</p> : null}
      </div>

      {loading ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-red-600" />
          Loading orders...
        </div>
      ) : null}

      {!loading && error ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {!loading && !error && safeOrders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
          {emptyText}
        </div>
      ) : null}

      {!loading && !error && safeOrders.length > 0 ? (
        <div className="mt-4 space-y-3">
          {safeOrders.map((order) => (
            <article
              key={order?.id || order?.order_number}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {order?.order_number || `Order #${order?.id || "--"}`}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(order?.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusBadgeClass(
                      order?.status
                    )}`}
                  >
                    {order?.status || "pending"}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {formatOrderTotal(order, fallbackCurrency)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
