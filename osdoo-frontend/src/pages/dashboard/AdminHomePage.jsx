import { useEffect, useState } from "react";
import { getAdminSummary } from "../../services/adminService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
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

export default function AdminHomePage() {
  const { platformName } = usePlatformBranding();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  async function load({ silent = false } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");
      const data = await getAdminSummary();
      setSummary(data || {});
      setLastUpdated(new Date());
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load admin summary."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="rounded-[28px] border border-slate-200/90 bg-white p-10 shadow-[0_12px_44px_rgba(15,23,42,0.06)]">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {platformName} Admin Overview
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-slate-500">
          Loading {platformName} admin summary...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
            {platformName} Admin Overview
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-500">
            SaaS operational summary across all restaurants running on {platformName}.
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

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-relaxed text-red-700 shadow-sm">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Card title="Total Restaurants" value={summary?.total_restaurants ?? 0} />
        <Card title="Active Restaurants" value={summary?.active_restaurants ?? 0} />
        <Card title="Total Users" value={summary?.total_users ?? 0} />
        <Card title="Total Customers" value={summary?.total_customers ?? 0} />
        <Card title="Total Orders" value={summary?.total_orders ?? 0} />
        <Card title="Total Revenue" value={formatMoney(summary?.total_revenue ?? 0)} />
      </div>
    </div>
  );
}
