import { useEffect, useState } from "react";
import { getOrders } from "../../services/orderService";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

export default function DashboardHomePage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      setLoading(true);
      const data = await getOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load dashboard home orders:", error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  const totalOrders = orders.length;
  const pending = orders.filter(
    (order) => String(order.status || "").toLowerCase() === "pending"
  ).length;
  const active = orders.filter((order) =>
    ["confirmed", "preparing", "ready"].includes(
      String(order.status || "").toLowerCase()
    )
  ).length;
  const completed = orders.filter(
    (order) => String(order.status || "").toLowerCase() === "completed"
  ).length;

  return (
    <div className="space-y-8">
      {/* HEADER */}
      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
          Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Dashboard Overview
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Monitor your restaurant performance and follow order activity in real time.
        </p>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Orders
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {totalOrders}
          </div>
        </div>

        <div className="rounded-[28px] border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Pending
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {pending}
          </div>
        </div>

        <div className="rounded-[28px] border border-cyan-200 bg-gradient-to-br from-cyan-50 to-blue-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-cyan-500">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-cyan-600">
            {active}
          </div>
        </div>

        <div className="rounded-[28px] border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Completed
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {completed}
          </div>
        </div>
      </div>

      {/* RECENT ORDERS */}
      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Recent Orders
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Latest activity from your restaurant orders.
            </p>
          </div>

          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
            Live data
          </span>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500">Loading recent orders...</div>
        ) : orders.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
            No orders yet.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.slice(0, 5).map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-3 rounded-[22px] border border-slate-200 bg-slate-50 p-4 transition hover:bg-white sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {order.order_number || `Order #${order.id}`}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {order.customer_name || "Guest"}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-slate-600 border border-slate-200">
                    {order.status || "pending"}
                  </span>

                  <div className="text-sm font-bold text-slate-900">
                    {formatMoney(order.total)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}