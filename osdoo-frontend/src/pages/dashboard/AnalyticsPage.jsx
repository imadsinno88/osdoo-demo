import { useEffect, useMemo, useState } from "react";
import { getDashboardSummary } from "../../services/dashboardService";

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value) {
  return `$${toNumber(value).toFixed(2)}`;
}

function getSummaryValue(summary, keys, fallback = 0) {
  for (const key of keys) {
    if (summary?.[key] !== undefined && summary?.[key] !== null) {
      return summary[key];
    }
  }
  return fallback;
}

function MetricCard({ title, value, subtitle = "" }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </div>
      <div className="mt-2 text-3xl font-extrabold text-slate-900">{value}</div>
      {subtitle ? (
        <div className="mt-2 text-sm text-slate-500">{subtitle}</div>
      ) : null}
    </div>
  );
}

function DistributionRow({ label, value, total, tone }) {
  const safeTotal = total > 0 ? total : 1;
  const width = Math.max(0, Math.min(100, (value / safeTotal) * 100));

  const toneClass =
    tone === "pending"
      ? "bg-amber-500"
      : tone === "active"
      ? "bg-cyan-500"
      : tone === "completed"
      ? "bg-emerald-500"
      : tone === "cancelled"
      ? "bg-red-500"
      : "bg-slate-500";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">{value}</span>
      </div>

      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${toneClass}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadSummary({ silent = false } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const data = await getDashboardSummary();
      setSummary(data || {});
    } catch (err) {
      console.error("Analytics load failed:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load analytics summary."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadSummary();
  }, []);

  const metrics = useMemo(() => {
    const totalOrders = toNumber(
      getSummaryValue(summary, ["total_orders_count", "total_orders", "orders_count", "totalOrders"], 0)
    );

    const pendingOrders = toNumber(
      getSummaryValue(summary, ["pending_orders_count", "pending_orders", "pendingOrders"], 0)
    );

    const activeOrders = toNumber(
      getSummaryValue(summary, ["active_orders_count", "active_orders", "activeOrders"], 0)
    );

    const completedOrders = toNumber(
      getSummaryValue(summary, ["completed_orders_count", "completed_orders", "completedOrders"], 0)
    );

    const cancelledOrders = toNumber(
      getSummaryValue(summary, ["cancelled_orders_count", "cancelled_orders", "cancelledOrders"], 0)
    );

    const revenue = toNumber(
      getSummaryValue(
        summary,
        ["total_revenue", "revenue", "sales_total", "totalSales"],
        0
      )
    );

    const completionRate =
      totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0;

    const activeLoad =
      totalOrders > 0 ? Math.round((activeOrders / totalOrders) * 100) : 0;

    return {
      totalOrders,
      pendingOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      revenue,
      completionRate,
      activeLoad,
    };
  }, [summary]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
        <p className="mt-3 text-sm text-slate-500">Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
          <p className="mt-2 text-sm text-slate-500">
            Real dashboard analytics based on current restaurant order data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadSummary({ silent: true })}
          disabled={refreshing}
          className="btn-secondary"
        >
          {refreshing ? "Refreshing..." : "Refresh Analytics"}
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          title="Total Orders"
          value={metrics.totalOrders}
          subtitle="All orders recorded for this restaurant"
        />

        <MetricCard
          title="Revenue"
          value={formatMoney(metrics.revenue)}
          subtitle="Total collected order value"
        />

        <MetricCard
          title="Completion Rate"
          value={`${metrics.completionRate}%`}
          subtitle="Completed orders divided by total orders"
        />

        <MetricCard
          title="Pending Orders"
          value={metrics.pendingOrders}
          subtitle="Orders still waiting for action"
        />

        <MetricCard
          title="Active Orders"
          value={metrics.activeOrders}
          subtitle={`${metrics.activeLoad}% of all orders currently active`}
        />

        <MetricCard
          title="Completed Orders"
          value={metrics.completedOrders}
          subtitle="Orders fully delivered or fulfilled"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">
            Order Status Distribution
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Live breakdown of current order statuses.
          </p>

          <div className="mt-6 space-y-5">
            <DistributionRow
              label="Pending"
              value={metrics.pendingOrders}
              total={metrics.totalOrders}
              tone="pending"
            />
            <DistributionRow
              label="Active"
              value={metrics.activeOrders}
              total={metrics.totalOrders}
              tone="active"
            />
            <DistributionRow
              label="Completed"
              value={metrics.completedOrders}
              total={metrics.totalOrders}
              tone="completed"
            />
            <DistributionRow
              label="Cancelled"
              value={metrics.cancelledOrders}
              total={metrics.totalOrders}
              tone="cancelled"
            />
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">
            Performance Snapshot
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Quick operational reading for today’s system state.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Completed
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-600">
                {metrics.completedOrders}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Cancelled
              </div>
              <div className="mt-2 text-2xl font-extrabold text-red-600">
                {metrics.cancelledOrders}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Revenue / Order
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatMoney(
                  metrics.totalOrders > 0
                    ? metrics.revenue / metrics.totalOrders
                    : 0
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                System State
              </div>
              <div className="mt-2 text-base font-bold text-slate-900">
                {metrics.pendingOrders > 0 ? "Needs attention" : "Stable"}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}