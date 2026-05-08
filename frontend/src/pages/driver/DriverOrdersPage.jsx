import { useCallback, useEffect, useRef, useState } from "react";
import {
  getDriverOverview,
  updateDriverOrderStatus,
  acceptDriverOrderAssignment,
  rejectDriverOrderAssignment,
  skipDriverOrderAssignment,
  updateDriverLocation,
} from "../../services/driverOrderService";
import { getEcho } from "../../services/realtime";
import { getStoredUser } from "../../utils/authStorage";
import {
  getNotificationPermission,
  playNewAssignmentAlert,
  playReminderChime,
  requestNotificationPermission,
  showDriverPendingNotification,
} from "../../utils/driverPageAlerts";
import { stopAllPlayingAudio } from "../../utils/orderAlert";
import { PageErrorPanel, PageLoadingPanel, PageRefreshErrorBanner } from "../../components/PageLoadState";
import { getLoadErrorMessage } from "../../utils/loadErrors";
import { formatMoney as formatCurrencyMoney, resolveCurrencyCode } from "../../utils/currency";
import {
  formatOrderDeliveryAddress,
  formatOrderDeliveryNote,
  formatOrderReceiverSummary,
} from "../../utils/orderDeliveryAddress";

const POLL_MS = 8000;
const MIN_FETCH_GAP_MS = 2000;
const REMIND_MS = 14000;
const REMINDER_MAX_CYCLES = 3;
const ALERT_IDS_STORAGE_KEY = "osdoo_driver_notified_pending";

/** Per tab session; survives duplicate chimes on re-render; backed by sessionStorage. */
const sessionNotifiedDriverPendingIds = new Set();

function restoreNotifiedIdsFromStorage() {
  try {
    const raw = sessionStorage.getItem(ALERT_IDS_STORAGE_KEY);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return;
    arr.forEach((id) => {
      const n = Number(id);
      if (Number.isFinite(n)) {
        sessionNotifiedDriverPendingIds.add(n);
      }
    });
  } catch {
    /* empty */
  }
}

function persistNotifiedIdsToStorage() {
  try {
    sessionStorage.setItem(
      ALERT_IDS_STORAGE_KEY,
      JSON.stringify([...sessionNotifiedDriverPendingIds])
    );
  } catch {
    /* empty */
  }
}

function isWithinResponseWindow(o) {
  const exp = o?.driver_assignment_expires_at;
  if (!exp) {
    return true;
  }
  try {
    return new Date(exp).getTime() > Date.now();
  } catch {
    return true;
  }
}

function formatMoney(value, currency) {
  return formatCurrencyMoney(Number(value || 0), resolveCurrencyCode(currency));
}

function formatWhen(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return "—";
  }
}

function isAssignmentPending(o) {
  return String(o?.driver_assignment_status || "").toLowerCase() === "pending";
}

function statusClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "out_for_delivery") {
    return "bg-amber-100 text-amber-800 border-amber-200";
  }
  if (s === "delivered" || s === "completed") {
    return "bg-emerald-100 text-emerald-800 border-emerald-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function OrderCardBody({ o, showEarning = false, children, attentionPending = false }) {
  const formattedDeliveryAddress = formatOrderDeliveryAddress(o);
  const receiverSummary = formatOrderReceiverSummary(o);
  const deliveryNote = formatOrderDeliveryNote(o);
  const liClass = attentionPending
    ? "rounded-2xl border-2 border-violet-500 bg-gradient-to-b from-violet-50/95 to-white p-4 shadow-md ring-2 ring-violet-200/80"
    : "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

  return (
    <li className={liClass}>
      {attentionPending ? (
        <div className="mb-3 flex flex-col gap-1.5 border-b border-violet-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-violet-800">
            New order · Action required
          </p>
          <p className="text-sm font-bold text-slate-900">Waiting for your response</p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            {o.order_number || `Order #${o.id}`}
          </p>
          <p className="mt-1 text-sm text-slate-500">{formatWhen(o.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {isAssignmentPending(o) ? (
            <span className="inline-flex rounded-full border border-violet-200 bg-violet-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-violet-900">
              Response needed
            </span>
          ) : null}
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusClass(
              o.status
            )}`}
          >
            {o.status || "—"}
          </span>
        </div>
      </div>

      <p className="mt-2 text-sm font-bold text-slate-900">
        {o.customer_name || "Customer"}
        {o.customer_phone ? (
          <span className="font-semibold text-slate-500"> · {o.customer_phone}</span>
        ) : null}
      </p>
      {formattedDeliveryAddress ? (
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          {formattedDeliveryAddress}
        </p>
      ) : null}
      {receiverSummary ? (
        <p className="mt-1 text-xs font-semibold text-slate-600">{receiverSummary}</p>
      ) : null}
      {deliveryNote ? (
        <p className="mt-1 text-xs text-slate-500">Note: {deliveryNote}</p>
      ) : null}

      {Array.isArray(o.items) && o.items.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs text-slate-500">
          {o.items.map((it) => (
            <li key={it.id}>
              {it.quantity}× {it.item_name}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="mt-2 text-xs text-slate-500">
        Delivery fee {formatMoney(o.delivery_fee, o.currency)}
      </p>
      <p className="mt-0.5 text-sm font-extrabold text-slate-800">
        Order total {formatMoney(o.total, o.currency)}
      </p>
      {showEarning && o.driver_earning_amount != null ? (
        <p className="mt-1 text-sm font-extrabold text-emerald-800">
          Your earning: {formatMoney(o.driver_earning_amount, o.currency)}
        </p>
      ) : null}
      {children}
    </li>
  );
}

export default function DriverOrdersPage() {
  const [activeOrders, setActiveOrders] = useState([]);
  const [completedOrders, setCompletedOrders] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const dataReadyRef = useRef(false);
  const [busyId, setBusyId] = useState(null);
  const [lastSyncLabel, setLastSyncLabel] = useState("");
  const [soundOn, setSoundOn] = useState(true);
  const [notifStatus, setNotifStatus] = useState("default");
  const [reminderSuppressed, setReminderSuppressed] = useState(false);

  const loadInFlightRef = useRef(false);
  const lastFetchAtRef = useRef(0);
  const soundEnabledRef = useRef(true);
  const activeAudioInstancesRef = useRef([]);
  const secondBeepTimeoutsRef = useRef([]);
  const reminderIntervalRef = useRef(null);
  const reminderCycleCountRef = useRef(0);
  const realtimeDebounceRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    setNotifStatus(getNotificationPermission());
  }, []);

  useEffect(() => {
    restoreNotifiedIdsFromStorage();
  }, []);

  const load = useCallback(async (opts = {}) => {
    const silent = Boolean(opts.silent);
    const force = Boolean(opts.force);
    if (loadInFlightRef.current) {
      return;
    }
    if (!force) {
      const now = Date.now();
      if (
        lastFetchAtRef.current > 0 &&
        now - lastFetchAtRef.current < MIN_FETCH_GAP_MS
      ) {
        return;
      }
    }
    loadInFlightRef.current = true;
    if (!silent) {
      setLoading(true);
    }
      if (!silent) {
        setError("");
    } else {
      setRefreshError("");
    }
    try {
      const data = await getDriverOverview();
      setActiveOrders(data.active_orders);
      setCompletedOrders(data.completed_orders);
      setEarnings(data.earnings);
      setError("");
      setRefreshError("");
      if (!silent) {
        dataReadyRef.current = true;
        setHasLoadedOnce(true);
      }
      try {
        setLastSyncLabel(new Date().toLocaleTimeString());
      } catch {
        setLastSyncLabel("");
      }
    } catch (e) {
      const msg = getLoadErrorMessage(
        e,
        "Could not load your deliveries."
      );
      if (!silent) {
        setError(msg);
        if (!dataReadyRef.current) {
          setActiveOrders([]);
          setCompletedOrders([]);
          setEarnings(null);
        }
      } else {
        setRefreshError(msg);
      }
    } finally {
      loadInFlightRef.current = false;
      lastFetchAtRef.current = Date.now();
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    load({ silent: false });
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => {
      load({ silent: true });
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    const me = getStoredUser();
    const restaurantId = me?.restaurant_id ? Number(me.restaurant_id) : null;
    if (!restaurantId) {
      return undefined;
    }

    let echo = null;
    const channelName = `restaurant.${restaurantId}`;

    try {
      echo = getEcho();
      if (!echo) {
        return undefined;
      }
    } catch {
      return undefined;
    }

    const scheduleRefresh = () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      realtimeDebounceRef.current = window.setTimeout(() => {
        load({ silent: true });
      }, 400);
    };

    echo
      .private(channelName)
      .listen(".order.updated", scheduleRefresh)
      .listen(".order.created", scheduleRefresh);

    return () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      if (echo) {
        try {
          echo.leave(`private-${channelName}`);
        } catch (e) {
          /* leave only */
        }
      }
    };
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator?.geolocation) {
      return undefined;
    }

    let cancelled = false;
    let intervalId = null;

    const pushCurrentLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (cancelled) {
            return;
          }
          void updateDriverLocation(
            position.coords.latitude,
            position.coords.longitude
          ).catch(() => {
            // Silent best-effort: location only helps smart dispatch.
          });
        },
        () => {
          // Silent best-effort: avoid surfacing background geo errors here.
        },
        {
          enableHighAccuracy: false,
          maximumAge: 5 * 60 * 1000,
          timeout: 10_000,
        }
      );
    };

    const maybeStartLocationUpdates = async () => {
      if (!navigator.permissions?.query) {
        return;
      }

      try {
        const permission = await navigator.permissions.query({
          name: "geolocation",
        });

        if (cancelled || permission.state !== "granted") {
          return;
        }

        pushCurrentLocation();
        intervalId = window.setInterval(pushCurrentLocation, 120000);
      } catch {
        // Older browsers / unsupported permissions API: keep feature dormant.
      }
    };

    void maybeStartLocationUpdates();

    return () => {
      cancelled = true;
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    };
  }, []);

  useEffect(() => {
    const pending = activeOrders.filter((o) => isAssignmentPending(o));
    const pendingIds = new Set(pending.map((o) => o.id));

    for (const id of Array.from(sessionNotifiedDriverPendingIds)) {
      if (!pendingIds.has(id)) {
        sessionNotifiedDriverPendingIds.delete(id);
      }
    }
    persistNotifiedIdsToStorage();

    const newly = pending.filter(
      (o) =>
        !sessionNotifiedDriverPendingIds.has(o.id) && isWithinResponseWindow(o)
    );
    if (newly.length === 0) {
      return;
    }
    for (const o of newly) {
      sessionNotifiedDriverPendingIds.add(o.id);
    }
    persistNotifiedIdsToStorage();

    if (soundEnabledRef.current) {
      void playNewAssignmentAlert({
        activeAudioInstancesRef,
        secondBeepTimeoutsRef,
      });
    }
    showDriverPendingNotification({
      order: newly[0],
      count: newly.length,
    });
  }, [activeOrders]);

  const pendingKey = activeOrders
    .filter((o) => isAssignmentPending(o))
    .map((o) => o.id)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    setReminderSuppressed(false);
  }, [pendingKey]);

  useEffect(() => {
    if (reminderIntervalRef.current) {
      window.clearInterval(reminderIntervalRef.current);
      reminderIntervalRef.current = null;
    }
    reminderCycleCountRef.current = 0;
    if (!pendingKey || reminderSuppressed) {
      return undefined;
    }
    reminderIntervalRef.current = window.setInterval(() => {
      if (!soundEnabledRef.current) {
        return;
      }
      reminderCycleCountRef.current += 1;
      if (reminderCycleCountRef.current > REMINDER_MAX_CYCLES) {
        if (reminderIntervalRef.current) {
          window.clearInterval(reminderIntervalRef.current);
          reminderIntervalRef.current = null;
        }
        return;
      }
      playReminderChime();
    }, REMIND_MS);
    return () => {
      if (reminderIntervalRef.current) {
        window.clearInterval(reminderIntervalRef.current);
        reminderIntervalRef.current = null;
      }
    };
  }, [pendingKey, reminderSuppressed]);

  useEffect(() => {
    if (!pendingKey) {
      return undefined;
    }
    const onInteract = () => {
      setReminderSuppressed(true);
    };
    window.addEventListener("scroll", onInteract, { passive: true });
    window.addEventListener("click", onInteract, true);
    return () => {
      window.removeEventListener("scroll", onInteract);
      window.removeEventListener("click", onInteract, true);
    };
  }, [pendingKey]);

  async function handleStatus(orderId, status) {
    setBusyId(orderId);
    setError("");
    try {
      await updateDriverOrderStatus(orderId, status);
      await load({ silent: true, force: true });
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          e?.message ||
          "Update failed. Try again."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssignmentAction(orderId, action) {
    setBusyId(orderId);
    setError("");
    try {
      if (action === "accept") {
        await acceptDriverOrderAssignment(orderId);
      } else if (action === "reject") {
        await rejectDriverOrderAssignment(orderId);
      } else if (action === "skip") {
        await skipDriverOrderAssignment(orderId);
      }
      await load({ silent: true, force: true });
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          e?.message ||
          "Action failed. Try again."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnableNotifications() {
    try {
      const r = await requestNotificationPermission();
      setNotifStatus(r);
    } catch (e) {
      setNotifStatus("denied");
    }
  }

  if (loading) {
    return (
      <PageLoadingPanel
        title="Deliveries & earnings"
        message="Loading your driver dashboard…"
      />
    );
  }

  if (error && !hasLoadedOnce) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={error}
        onRetry={() => load({ silent: false, force: true })}
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-slate-900">Deliveries & earnings</h2>
        <p className="mt-1 text-sm text-slate-500">
          The list updates automatically so you do not miss new offers. Pending
          orders need your response before you can start the route.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold">
            Auto-refresh: every {POLL_MS / 1000}s
          </span>
          {lastSyncLabel ? (
            <span className="text-slate-500">Last sync {lastSyncLabel}</span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setSoundOn((s) => {
                const next = !s;
                if (!next) {
                  stopAllPlayingAudio(activeAudioInstancesRef);
                }
                return next;
              });
            }}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-800"
          >
            {soundOn ? "Mute sounds" : "Unmute sounds"}
          </button>
          {getNotificationPermission() === "default" || getNotificationPermission() === "denied" ? (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="rounded-full border border-slate-200 bg-slate-900 px-2.5 py-1 font-bold text-white"
            >
              {notifStatus === "denied"
                ? "Notifications blocked in browser"
                : "Enable desktop notifications"}
            </button>
          ) : getNotificationPermission() === "granted" ? (
            <span className="text-emerald-700">Desktop notifications on</span>
          ) : null}
        </div>
      </div>

      {earnings ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              All-time
            </p>
            <p className="text-lg font-black text-slate-900">
              {earnings.total_deliveries ?? 0}
            </p>
            <p className="text-[10px] text-slate-500">deliveries</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Total
            </p>
            <p className="text-lg font-black text-slate-900">
              {formatMoney(earnings.total_earnings, earnings.currency)}
            </p>
            <p className="text-[10px] text-slate-500">earned</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              This month
            </p>
            <p className="text-lg font-black text-emerald-800">
              {formatMoney(earnings.this_month_earnings, earnings.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Last month
            </p>
            <p className="text-lg font-black text-slate-800">
              {formatMoney(earnings.last_month_earnings, earnings.currency)}
            </p>
          </div>
        </div>
      ) : null}

      <PageRefreshErrorBanner message={refreshError} />
      {error && hasLoadedOnce ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}

      <section>
        <h3 className="text-sm font-extrabold text-slate-800">Active orders</h3>
        {activeOrders.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-600">
            No open delivery orders assigned to you right now.
          </p>
        ) : (
          <ul className="mt-2 space-y-3">
            {activeOrders.map((o) => (
              <OrderCardBody
                key={o.id}
                o={o}
                showEarning={o.driver_earning_amount != null}
                attentionPending={isAssignmentPending(o)}
              >
                {isAssignmentPending(o) && o.driver_assignment_expires_at ? (
                  <p className="mt-2 text-sm font-semibold text-violet-900">
                    Respond by {formatWhen(o.driver_assignment_expires_at)}. If
                    you do not respond, the run may be reassigned.
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {isAssignmentPending(o) ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleAssignmentAction(o.id, "accept")}
                        className="inline-flex min-h-[40px] grow items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white sm:grow-0 disabled:opacity-60"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleAssignmentAction(o.id, "reject")}
                        className="inline-flex min-h-[40px] grow items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-900 sm:grow-0 disabled:opacity-60"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleAssignmentAction(o.id, "skip")}
                        className="inline-flex min-h-[40px] grow items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-800 sm:grow-0 disabled:opacity-60"
                      >
                        Skip
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleStatus(o.id, "out_for_delivery")}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-900 disabled:opacity-60"
                      >
                        Out for delivery
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleStatus(o.id, "delivered")}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                      >
                        Mark delivered
                      </button>
                    </>
                  )}
                </div>
              </OrderCardBody>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="text-sm font-extrabold text-slate-800">
          Completed (recent)
        </h3>
        {completedOrders.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No completed orders yet.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {completedOrders.map((o) => (
              <OrderCardBody key={o.id} o={o} showEarning />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
