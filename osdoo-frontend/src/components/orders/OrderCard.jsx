import { openWhatsApp } from "../../utils/whatsapp";
import {
  getStatusBadgeClass,
  formatMoney,
  formatDate,
} from "../../utils/orderHelpers";

export default function OrderCard({ order, isNew = false, onOpen }) {
  if (!order) return null;

  return (
    <div
      className={`card flex flex-col gap-4 p-5 transition md:flex-row md:items-center md:justify-between ${
        isNew ? "border-red-300 ring-2 ring-red-100 bg-red-50/40" : ""
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-lg font-bold text-slate-900">
            {order.order_number || `Order #${order.id || "--"}`}
          </div>

          {isNew ? (
            <span className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
              Alert
            </span>
          ) : null}
        </div>

        <div className="mt-1 text-sm text-slate-500">
          {order.customer_name || "Guest"}
        </div>

        <div className="mt-1 text-xs text-slate-400">
          {order.customer_phone || "--"} · {order.delivery_type || "--"} ·{" "}
          {formatDate(order.created_at)}
        </div>
      </div>

      <div className="flex flex-col gap-3 md:items-end">
        <div className="text-lg font-bold text-slate-900">
          {formatMoney(order.total)}
        </div>

        <span
          className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(
            order.status
          )}`}
        >
          {order.status || "pending"}
        </span>

        <div className="flex w-full flex-col gap-2 md:w-auto">
          <button type="button" onClick={onOpen} className="btn-primary">
            View & Manage
          </button>

          <button
            type="button"
            onClick={() => openWhatsApp(order, order.items || [], { mode: "full" })}
            className="w-full rounded-xl border border-green-700 bg-green-600 py-2 text-sm font-semibold text-white shadow-md hover:bg-green-700"
          >
            📲 Send to WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}