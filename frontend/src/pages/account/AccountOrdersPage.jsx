import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAccountOrders } from "../../services/accountService";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";

function formatMoney(n, currency) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return formatCurrency(v, currency);
}

function formatOrderWhen(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function statusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s.includes("cancel")) {
    return "border-slate-200 bg-slate-100 text-slate-700";
  }
  if (
    s.includes("delivered") ||
    s.includes("complete") ||
    /\b(done|fulfilled|closed)\b/.test(s)
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (s.includes("pending") || s.includes("new") || s.includes("received")) {
    return "border-amber-200 bg-amber-50 text-amber-900";
  }
  if (s.includes("prepar") || s.includes("cook") || s.includes("process")) {
    return "border-sky-200 bg-sky-50 text-sky-900";
  }
  return "border-slate-200 bg-white text-slate-800";
}

export default function AccountOrdersPage() {
  const {
    ready,
    loading,
    error: loadError,
    refreshError,
    run: runAccountOrdersFetch,
  } = usePageInitialFetch();
  const [orders, setOrders] = useState([]);
  const [currency, setCurrency] = useState(null);

  const loadOrders = useCallback(
    async (silent = false) => {
      await runAccountOrdersFetch(
        async () => {
          const data = await getAccountOrders();
          setOrders(Array.isArray(data?.orders) ? data.orders : []);
          setCurrency(resolveCurrencyCode(data?.currency));
          return data;
        },
        { silent, fallbackMessage: "Could not load orders." }
      );
    },
    [runAccountOrdersFetch]
  );

  useEffect(() => {
    void loadOrders(false);
    const interval = window.setInterval(() => {
      void loadOrders(true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [loadOrders]);

  if (loading) {
    return (
      <PageLoadingPanel title="Orders" message="Loading your orders…" />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load orders"
        message={loadError}
        onRetry={() => void loadOrders(false)}
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageRefreshErrorBanner message={refreshError} />

      <header className="border-b border-slate-100 pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Account
        </p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
          Orders
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Orders placed while signed in to your customer account.
        </p>
      </header>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-6 w-6"
              aria-hidden
            >
              <path
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="mt-4 font-bold text-slate-900">No orders yet</p>
          <p className="mt-2 text-sm text-slate-500">
            When you place orders while logged in, they will appear here.
          </p>
          <Link
            to="/discover"
            className="mt-8 inline-flex rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)]"
          >
            Browse the marketplace
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li
              key={o.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-[0_8px_28px_rgba(15,23,42,0.06)] sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-sm font-extrabold tracking-tight text-slate-900">
                    {o.order_number || "—"}
                  </p>
                  {o.restaurant_name ? (
                    <p className="text-sm font-semibold text-slate-700">
                      {o.restaurant_name}
                    </p>
                  ) : null}
                  <p className="text-xs text-slate-500">
                    {formatOrderWhen(o.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end sm:gap-3">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${statusBadgeClass(
                      o.status
                    )}`}
                  >
                    {o.status || "—"}
                  </span>
                  <p className="text-base font-black tabular-nums text-slate-900">
                    {formatMoney(
                      o.total,
                      resolveCurrencyCode(o?.currency, currency)
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={`/track-order/${encodeURIComponent(o.order_number)}`}
                  className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  Track order
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
