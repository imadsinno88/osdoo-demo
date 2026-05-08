import { useCallback, useEffect, useState } from "react";
import { getOrders } from "../../services/orderService";
import { getCurrentSubscription } from "../../services/subscriptionService";
import { getSettings } from "../../services/settingsService";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import { getStoredRestaurant } from "../../utils/authStorage";
import { getOwnerDashboardCopy } from "../../utils/ownerDashboardCopy";
import { formatMoney, getPrimaryCurrencyCode } from "../../utils/currency";

function formatDaysRemaining(value) {
  const days = Number(value || 0);

  if (!Number.isFinite(days)) {
    return 0;
  }

  return Math.max(0, Math.ceil(days));
}

export default function DashboardHomePage() {
  const {
    ready,
    loading,
    error: loadError,
    refreshError,
    run,
  } = usePageInitialFetch();
  const [orders, setOrders] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [settings, setSettings] = useState(null);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      await run(
        async () => {
          const [data, subscriptionData, settingsData] = await Promise.all([
            getOrders(),
            getCurrentSubscription().catch((err) => {
              console.warn("Failed to load subscription notice:", err);
              return null;
            }),
            getSettings().catch((err) => {
              console.warn("Failed to load settings for currency display:", err);
              return null;
            }),
          ]);
          setOrders(Array.isArray(data) ? data : []);
          setSubscription(subscriptionData?.subscription || null);
          setSettings(settingsData && typeof settingsData === "object" ? settingsData : null);
        },
        { silent, fallbackMessage: "Unable to load dashboard data." }
      );
    },
    [run]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const businessCopy = getOwnerDashboardCopy(getStoredRestaurant() || {});

  const primaryCode = getPrimaryCurrencyCode(settings);
  const fmtMoney = useCallback(
    (value) => formatMoney(Number(value || 0), primaryCode),
    [primaryCode]
  );

  if (loading) {
    return (
      <PageLoadingPanel
        title="Dashboard Overview"
        message="Loading your dashboard…"
      />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={loadError}
        onRetry={() => load()}
        retryLabel="Try again"
      />
    );
  }

  const totalOrders = orders.length;
  const pending = orders.filter(
    (order) => String(order.status || "").toLowerCase() === "pending"
  ).length;
  const active = orders.filter((order) =>
    [
      "confirmed",
      "preparing",
      "ready",
      "ready_for_delivery",
      "out_for_delivery",
    ].includes(String(order.status || "").toLowerCase())
  ).length;
  const completed = orders.filter((order) =>
    ["completed", "delivered"].includes(
      String(order.status || "").toLowerCase()
    )
  ).length;
  const subscriptionStatus = String(subscription?.status || "none").toLowerCase();
  const subscriptionDaysRemaining = formatDaysRemaining(
    subscription?.days_remaining
  );

  return (
    <div className="space-y-8">
      {/* HEADER */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Dashboard Overview
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {businessCopy.dashboardHomeIntro}
        </p>
      </div>

      <PageRefreshErrorBanner message={refreshError} />

      {subscriptionStatus === "expired" ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          Your subscription has expired. Basic usage remains available in this
          phase, but upgrading keeps your plan ready for future premium access.
        </div>
      ) : subscriptionStatus === "active" ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          Your subscription expires in {subscriptionDaysRemaining} days.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-semibold text-slate-600 shadow-sm">
          You are using basic access. Visit Subscription to choose a plan when
          you are ready.
        </div>
      )}

      {/* STATS */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Orders
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {totalOrders}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-500">
            Pending
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-600">
            {pending}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Active
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {active}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-500">
            Completed
          </div>
          <div className="mt-3 text-3xl font-extrabold text-emerald-600">
            {completed}
          </div>
        </div>
      </div>

      {/* RECENT ORDERS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Recent Orders
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {businessCopy.dashboardRecentOrdersLine}
            </p>
          </div>

          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            Live data
          </span>
        </div>

        {orders.length === 0 ? (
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
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                    {order.status || "pending"}
                  </span>

                  <div className="text-sm font-bold text-slate-900">
                    {fmtMoney(order.total)}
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

