import { useCallback, useEffect, useMemo, useState } from "react";
import { getAdminAnalytics } from "../../services/adminService";
import { downloadAdminReport } from "../../services/businessDataService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value, currency) {
  return formatCurrency(toNumber(value), currency);
}

function formatLastUpdated(date) {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }

  try {
    return date.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return date.toISOString();
  }
}

function Card({ title, value, subtitle = "" }) {
  return (
    <div className="rounded-[22px] border border-slate-200/90 bg-white p-6 shadow-[0_10px_40px_rgba(15,23,42,0.06)] transition-shadow duration-200 hover:shadow-[0_16px_48px_rgba(15,23,42,0.09)]">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {title}
      </div>
      <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        {value}
      </div>
      {subtitle ? (
        <div className="mt-2.5 text-sm leading-relaxed text-slate-500">
          {subtitle}
        </div>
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
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="shrink-0 tabular-nums text-sm font-bold text-slate-900">
          {value}
        </span>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100/90 ring-1 ring-slate-200/60">
        <div
          className={`h-full rounded-full ${toneClass} shadow-sm transition-[width] duration-300`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function SnapshotStat({ label, value, valueClassName }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-sm">
      <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
        {label}
      </div>
      <div className={`mt-2.5 text-2xl font-extrabold tracking-tight ${valueClassName}`}>
        {value}
      </div>
    </div>
  );
}

function normalizeCurrencyRows(entries) {
  if (!Array.isArray(entries)) {
    return [];
  }

  return entries
    .map((entry) => ({
      currency: resolveCurrencyCode(entry?.currency),
      total: toNumber(entry?.total),
      average: toNumber(entry?.average),
      orders: toNumber(entry?.orders),
    }))
    .filter((entry) => entry.currency);
}

export default function AdminAnalyticsPage() {
  const { platformName } = usePlatformBranding();
  const {
    ready,
    loading,
    error,
    refreshing,
    refreshError,
    run,
  } = usePageInitialFetch();
  const [analytics, setAnalytics] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [reportBusy, setReportBusy] = useState("");
  const [reportError, setReportError] = useState("");

  const load = useCallback(
    async ({ silent = false } = {}) => {
      await run(
        async () => {
          const data = await getAdminAnalytics();
          setAnalytics(data || {});
          setLastUpdated(new Date());
        },
        { silent, fallbackMessage: "Unable to load admin analytics." }
      );
    },
    [run]
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDownloadReport(range) {
    const safeRange = String(range || "").toLowerCase();
    if (!["daily", "monthly", "quarterly"].includes(safeRange)) {
      return;
    }

    try {
      setReportBusy(safeRange);
      setReportError("");
      await downloadAdminReport(safeRange, "pdf");
    } catch (err) {
      console.error("Admin report download failed:", err);
      setReportError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to download admin report."
      );
    } finally {
      setReportBusy("");
    }
  }

  const metrics = useMemo(() => {
    const totalRestaurants = toNumber(analytics?.total_restaurants);
    const activeRestaurants = toNumber(analytics?.active_restaurants);
    const totalUsers = toNumber(analytics?.total_users);
    const totalCustomers = toNumber(analytics?.total_customers);

    const totalOrders = toNumber(analytics?.total_orders);
    const pendingOrders = toNumber(analytics?.pending_orders);
    const activeOrders = toNumber(analytics?.active_orders);
    const completedOrders = toNumber(analytics?.completed_orders);
    const cancelledOrders = toNumber(analytics?.cancelled_orders);

    const revenueByCurrency = normalizeCurrencyRows(analytics?.revenue_by_currency);
    const averageByCurrency = normalizeCurrencyRows(
      analytics?.average_order_value_by_currency
    );
    const totalRevenue = revenueByCurrency.length === 1
      ? revenueByCurrency[0].total
      : 0;
    const averageOrderValue = revenueByCurrency.length === 1
      ? toNumber(analytics?.average_order_value)
      : 0;

    const completionRate =
      totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0;

    return {
      totalRestaurants,
      activeRestaurants,
      totalUsers,
      totalCustomers,
      totalOrders,
      pendingOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      revenueByCurrency,
      averageByCurrency,
      totalRevenue,
      averageOrderValue,
      completionRate,
    };
  }, [analytics]);
  const singleRevenueCurrency =
    metrics.revenueByCurrency.length === 1
      ? metrics.revenueByCurrency[0].currency
      : null;
  const revenueValue =
    metrics.revenueByCurrency.length === 1
      ? formatMoney(metrics.totalRevenue, singleRevenueCurrency)
      : metrics.revenueByCurrency.length > 1
        ? `${metrics.revenueByCurrency.length} currencies`
        : "N/A";
  const revenueSubtitle =
    metrics.revenueByCurrency.length > 1
      ? metrics.revenueByCurrency
          .map((entry) => `${entry.currency}: ${formatMoney(entry.total, entry.currency)}`)
          .join(" • ")
      : "";
  const aovValue =
    metrics.averageByCurrency.length === 1
      ? formatMoney(metrics.averageByCurrency[0].average, metrics.averageByCurrency[0].currency)
      : metrics.averageByCurrency.length > 1
        ? "Per currency"
        : "N/A";
  const aovSubtitle =
    metrics.averageByCurrency.length > 1
      ? metrics.averageByCurrency
          .map((entry) => `${entry.currency}: ${formatMoney(entry.average, entry.currency)}`)
          .join(" • ")
      : "Total revenue ÷ fulfilled order count (completed or delivered).";

  if (loading) {
    return (
      <PageLoadingPanel
        title={`${platformName} Analytics`}
        message={`Loading ${platformName} analytics…`}
      />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={error}
        onRetry={() => load()}
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
            {platformName}
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
            Admin Analytics
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-500">
            {platformName}-wide analytics across the platform.
          </p>
          {lastUpdated ? (
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Last updated{" "}
              <span className="font-bold normal-case tracking-normal text-slate-600">
                {formatLastUpdated(lastUpdated)}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => load({ silent: true })}
              disabled={refreshing || Boolean(reportBusy)}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            {["daily", "monthly", "quarterly"].map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => handleDownloadReport(range)}
                disabled={refreshing || Boolean(reportBusy)}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {reportBusy === range
                  ? `Downloading ${range}…`
                  : `${range[0].toUpperCase()}${range.slice(1)} PDF`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <PageRefreshErrorBanner message={refreshError} />
      <PageRefreshErrorBanner message={reportError} />

      <section aria-label="Key platform metrics">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-slate-500">
            Overview
          </h3>
          <p className="text-xs text-slate-400">
            Revenue and AOV use fulfilled orders (completed or delivered) only
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Card title="Total Businesses" value={metrics.totalRestaurants} />
          <Card title="Active Businesses" value={metrics.activeRestaurants} />
          <Card title="Total Users" value={metrics.totalUsers} />
          <Card title="Total Customers" value={metrics.totalCustomers} />
          <Card title="Total Orders" value={metrics.totalOrders} />
          <Card
            title="Total Revenue"
            value={revenueValue}
            subtitle={revenueSubtitle}
          />
          <Card
            title="Completion Rate"
            value={`${metrics.completionRate}%`}
            subtitle="Fulfilled orders (completed or delivered) divided by all orders"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_12px_44px_rgba(15,23,42,0.06)]">
          <div className="border-b border-slate-100 pb-5">
            <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
              {platformName} order distribution
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Order status mix across the whole system (shares of total orders).
            </p>
          </div>

          <div className="mt-6 space-y-6">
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

        <section className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_12px_44px_rgba(15,23,42,0.06)]">
          <div className="border-b border-slate-100 pb-5">
            <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
              {platformName} snapshot
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Quick read on volume and the API-reported average order value.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SnapshotStat
              label="Pending"
              value={metrics.pendingOrders}
              valueClassName="text-amber-600"
            />
            <SnapshotStat
              label="Completed"
              value={metrics.completedOrders}
              valueClassName="text-emerald-600"
            />
            <SnapshotStat
              label="Cancelled"
              value={metrics.cancelledOrders}
              valueClassName="text-[var(--color-primary)]"
            />
            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-sm sm:col-span-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Avg order value
              </div>
              <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                {aovValue}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                {aovSubtitle}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

