import { useCallback, useEffect, useState } from "react";
import { getAdminSummary } from "../../services/adminService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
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

function StatusPill({ active }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
        active
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-500"
      }`}
    >
      {active ? "Active" : "Suspended"}
    </span>
  );
}

function normalizeRevenueByCurrency(payload) {
  const raw = Array.isArray(payload?.revenue_by_currency)
    ? payload.revenue_by_currency
    : [];

  if (raw.length > 0) {
    return raw
      .map((entry) => ({
        currency: resolveCurrencyCode(entry?.currency),
        total: Number(entry?.total || 0),
      }))
      .filter((entry) => entry.currency);
  }

  if (payload?.currency && payload?.total_revenue != null) {
    return [
      {
        currency: resolveCurrencyCode(payload.currency),
        total: Number(payload.total_revenue || 0),
      },
    ];
  }

  return [];
}

export default function AdminHomePage() {
  const { platformName } = usePlatformBranding();
  const {
    ready,
    loading,
    error,
    refreshing,
    refreshError,
    run,
  } = usePageInitialFetch();
  const [summary, setSummary] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      await run(
        async () => {
          const data = await getAdminSummary();
          setSummary(data || {});
          setLastUpdated(new Date());
        },
        { silent, fallbackMessage: "Unable to load admin summary." }
      );
    },
    [run]
  );

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <PageLoadingPanel
        title={`${platformName} Admin Overview`}
        message={`Loading ${platformName} admin summary…`}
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

  const revenueByCurrency = normalizeRevenueByCurrency(summary);
  const hasMixedCurrencies = revenueByCurrency.length > 1;
  const revenueSubtitle = hasMixedCurrencies
    ? revenueByCurrency
        .map((entry) => `${entry.currency}: ${formatMoney(entry.total, entry.currency)}`)
        .join(" • ")
    : "";
  const revenueValue =
    revenueByCurrency.length === 1
      ? formatMoney(revenueByCurrency[0].total, revenueByCurrency[0].currency)
      : hasMixedCurrencies
        ? `${revenueByCurrency.length} currencies`
        : "N/A";

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
            {platformName} Admin Overview
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-500">
            SaaS operational summary across all businesses on {platformName}.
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
          <button
            type="button"
            onClick={() => load({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <PageRefreshErrorBanner message={refreshError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Card title="Total Businesses" value={summary?.total_restaurants ?? 0} />
        <Card title="Grocery / Store" value={summary?.total_grocery_stores ?? 0} />
        <Card title="Active Businesses" value={summary?.active_restaurants ?? 0} />
        <Card title="Total Items" value={summary?.total_items ?? 0} />
        <Card title="Total Users" value={summary?.total_users ?? 0} />
        <Card title="Total Customers" value={summary?.total_customers ?? 0} />
        <Card title="Total Orders" value={summary?.total_orders ?? 0} />
        <Card
          title="Total Revenue"
          value={revenueValue}
          subtitle={revenueSubtitle}
        />
      </div>

      <div className="rounded-[24px] border border-slate-200/90 bg-white p-6 shadow-[0_10px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Light Analytics
            </p>
            <h3 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
              Top Stores
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Ranked by order volume first, then item count.
            </p>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
            Admin-safe overview
          </p>
        </div>

        {Array.isArray(summary?.top_stores) && summary.top_stores.length > 0 ? (
          <div className="mt-5 grid gap-3">
            {summary.top_stores.map((store, index) => (
              <div
                key={store.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white">
                      {index + 1}
                    </span>
                    <h4 className="truncate text-base font-extrabold text-slate-900">
                      {store.name}
                    </h4>
                    <StatusPill active={store.is_active} />
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-500">
                    {(store.business_mode || "restaurant")
                      .replace(/_/g, " ")
                      .replace(/\b\w/g, (char) => char.toUpperCase())}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-600 sm:justify-end">
                  <span className="rounded-full bg-white px-3 py-1 shadow-sm">
                    Orders: {store.orders_count ?? 0}
                  </span>
                  <span className="rounded-full bg-white px-3 py-1 shadow-sm">
                    Items: {store.items_count ?? 0}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center text-sm font-semibold text-slate-500">
            No store analytics are available yet.
          </div>
        )}
      </div>
    </div>
  );
}
