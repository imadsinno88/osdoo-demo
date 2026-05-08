import { useEffect, useMemo, useState } from "react";
import LockedFeaturePage from "../../components/LockedFeaturePage";
import OwnerPlanUpgradeCallout from "../../components/OwnerPlanUpgradeCallout";
import { exportAnalyticsPdf, getDashboardSummary } from "../../services/dashboardService";
import { getStoredRestaurant } from "../../utils/authStorage";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import { getOwnerDashboardCopy } from "../../utils/ownerDashboardCopy";
import { hasFeature, isPlanFeatureDeniedError } from "../../utils/planAccess";

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value, currency) {
  return formatCurrency(toNumber(value), currency);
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
  const restaurant = getStoredRestaurant();
  const canAnalytics = hasFeature(restaurant, "analytics");
  const canPdfExport = hasFeature(restaurant, "pdf_export");
  const businessCopy = getOwnerDashboardCopy(restaurant);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(canAnalytics);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [planUpgradeRequired, setPlanUpgradeRequired] = useState(false);
  const [planUpgradeMessage, setPlanUpgradeMessage] = useState("");
  const [reportBusy, setReportBusy] = useState("");

  async function loadSummary({ silent = false } = {}) {
    if (silent && (refreshing || loading)) {
      return;
    }

    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
      setPlanUpgradeRequired(false);
      setPlanUpgradeMessage("");

      const data = await getDashboardSummary();
      setSummary(data || {});
    } catch (err) {
      console.error("Analytics load failed:", err);
      if (isPlanFeatureDeniedError(err)) {
        setPlanUpgradeRequired(true);
        setPlanUpgradeMessage(
          String(err?.response?.data?.message || "").trim()
        );
        setError("");
      } else {
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load analytics summary."
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleDownloadReport(range) {
    if (!canPdfExport) {
      setError("Your current plan does not include PDF export.");
      return;
    }

    const safeRange = String(range || "").toLowerCase();
    if (!["daily", "monthly", "quarterly"].includes(safeRange)) {
      return;
    }
    try {
      setReportBusy(safeRange);
      setError("");
      await exportAnalyticsPdf(safeRange);
    } catch (err) {
      console.error("Report download failed:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to download report."
      );
    } finally {
      setReportBusy("");
    }
  }

  useEffect(() => {
    if (!canAnalytics) {
      return;
    }
    loadSummary();
  }, [canAnalytics]);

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
    const totalVatCollected = toNumber(
      getSummaryValue(summary, ["total_vat_collected"], 0)
    );
    const netRevenueBeforeVat = toNumber(
      getSummaryValue(summary, ["net_revenue_before_vat"], Math.max(0, revenue - totalVatCollected))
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
      totalVatCollected,
      netRevenueBeforeVat,
      completionRate,
      activeLoad,
    };
  }, [summary]);
  const summaryCurrency = resolveCurrencyCode(summary?.currency);

  if (!canAnalytics) {
    return (
      <LockedFeaturePage
        title="Analytics is not included in your plan"
        featureName="Analytics"
        description="View order trends, revenue, and status breakdowns in one place. Upgrade your subscription to enable dashboard analytics, or ask your platform admin if you are on a custom plan."
        adminNote="Your platform admin can also enable features for your business on the plan they assign to you."
      />
    );
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
        <p className="mt-3 text-sm text-slate-500">Loading analytics...</p>
      </div>
    );
  }

  if (planUpgradeRequired) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
          <p className="mt-2 text-sm text-slate-500">
            {businessCopy.analyticsHeaderLine}
          </p>
        </div>
        <OwnerPlanUpgradeCallout message={planUpgradeMessage} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
          <p className="mt-2 text-sm text-slate-500">
            {businessCopy.analyticsHeaderLine}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:w-auto">
          <button
            type="button"
            onClick={() => loadSummary({ silent: true })}
            disabled={loading || refreshing || Boolean(reportBusy)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {refreshing ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
            ) : null}
            {refreshing ? "Refreshing..." : "Refresh Analytics"}
          </button>
          {canPdfExport ? (
            ["daily", "monthly", "quarterly"].map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => handleDownloadReport(range)}
                disabled={loading || refreshing || Boolean(reportBusy)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {reportBusy === range ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
                ) : null}
                {reportBusy === range
                  ? `Downloading ${range}...`
                  : `Download ${range[0].toUpperCase()}${range.slice(1)} Report`}
              </button>
            ))
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
              PDF export is not included in your current plan.
            </div>
          )}
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          title={businessCopy.metricTotalTitle}
          value={metrics.totalOrders}
          subtitle={businessCopy.metricTotalSubtitle}
        />

        <MetricCard
          title="Revenue"
          value={formatMoney(metrics.revenue, summaryCurrency)}
          subtitle={businessCopy.revenueSubtitle}
        />
        <MetricCard
          title="VAT Collected"
          value={formatMoney(metrics.totalVatCollected, summaryCurrency)}
          subtitle="Captured from placed orders"
        />
        <MetricCard
          title="Net Revenue (Before VAT)"
          value={formatMoney(metrics.netRevenueBeforeVat, summaryCurrency)}
          subtitle="Revenue excluding VAT"
        />

        <MetricCard
          title="Completion Rate"
          value={`${metrics.completionRate}%`}
          subtitle={businessCopy.completionRateSubtitle}
        />

        <MetricCard
          title={businessCopy.metricPendingTitle}
          value={metrics.pendingOrders}
          subtitle="Still waiting for action"
        />

        <MetricCard
          title={businessCopy.metricActiveTitle}
          value={metrics.activeOrders}
          subtitle={businessCopy.activeLoadSubtitle(metrics.activeLoad)}
        />

        <MetricCard
          title={businessCopy.metricCompletedTitle}
          value={metrics.completedOrders}
          subtitle={businessCopy.completedOrdersSubtitle}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">
            {businessCopy.statusDistributionTitle}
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
              <div className="mt-2 text-2xl font-extrabold text-[var(--color-primary)]">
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
                    : 0,
                  summaryCurrency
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

