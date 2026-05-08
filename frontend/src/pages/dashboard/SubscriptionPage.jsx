import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cancelSubscriptionAutoRenew,
  createStripeCheckoutSession,
  getAvailablePlans,
  getCurrentSubscription,
} from "../../services/subscriptionService";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getStoredRestaurant } from "../../utils/authStorage";
import { syncMe } from "../../services/authService";
import { BUSINESS_MODES, normalizeBusinessMode } from "../../utils/businessMode";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";

/**
 * Wording by business_mode — UI only, no API contract changes.
 */
function getSubscriptionPageCopy(mode) {
  const m = normalizeBusinessMode(mode);
  const shared = {
    loadingMessage: "Loading subscription…",
    eyebrow: "Subscription / plan",
    availablePlansTitle: "Available plans",
    currentPlanLabel: "Current plan",
  };

  if (m === BUSINESS_MODES.STORE) {
    return withOperationalBanners({
      ...shared,
      loadingTitle: "Store subscription & plan",
      pageTitle: "Store Subscription",
      pageSubtitle:
        "Review your plan and grow your business. Securely upgrade or extend your store subscription; payments run through Stripe.",
      noPaidBody:
        "No paid subscription yet. Your core store and owner tools stay available to keep selling.",
      expiredBody:
        "Your subscription has expired. You can keep using your owner workspace while you pick a new plan.",
      availablePlansIntro:
        "If you already have active subscription time, a new plan extends from your end date when applicable. Stripe secures payment.",
      ctaActive: "Extend plan",
      ctaInactive: "Choose plan",
    });
  }

  if (m === BUSINESS_MODES.GROCERY) {
    return withOperationalBanners({
      ...shared,
      loadingTitle: "Grocery subscription & plan",
      pageTitle: "Grocery Subscription",
      pageSubtitle:
        "Review your plan for your grocery storefront and catalog. Upgrades and extensions are billed securely with Stripe.",
      noPaidBody:
        "No paid subscription yet. Your core grocery and catalog tools in the owner workspace stay available.",
      expiredBody:
        "Your subscription has expired. You can keep using your owner workspace while you choose a new plan.",
      availablePlansIntro:
        "Add time to your plan when you are ready. If you are already active, the new term extends from your end date when applicable. Stripe secures payment.",
      ctaActive: "Extend plan",
      ctaInactive: "Choose plan",
    });
  }

  if (m === BUSINESS_MODES.HYBRID) {
    return withOperationalBanners({
      ...shared,
      loadingTitle: "Business subscription & plan",
      pageTitle: "Business Subscription",
      pageSubtitle:
        "Review your current plan and upgrade your business subscription. Payments are completed securely with Stripe.",
      noPaidBody:
        "No paid subscription yet. Core tools in your owner workspace stay available as you get started.",
      expiredBody:
        "Your subscription has expired. You can keep using your owner workspace while you renew.",
      availablePlansIntro:
        "When you are already on an active plan, a new plan extends from your end date when applicable. Stripe secures payment.",
      ctaActive: "Extend plan",
      ctaInactive: "Choose plan",
    });
  }

  return withOperationalBanners({
    ...shared,
    loadingTitle: "Subscription & plan",
    pageTitle: "Restaurant Subscription",
    pageSubtitle:
      "Review your current plan and securely upgrade or extend your restaurant subscription with Stripe.",
    noPaidBody:
      "No paid subscription yet. Basic usage in your owner workspace remains available.",
    expiredBody:
      "Your subscription has expired. Existing owner workspace access remains available while you renew.",
    availablePlansIntro:
      "Selecting a plan adds time from your current active expiry date when applicable. Stripe will handle payment securely.",
    ctaActive: "Extend plan",
    ctaInactive: "Upgrade plan",
  });
}

function withOperationalBanners(t) {
  return {
    ...t,
    billingFailed:
      "Subscription payment failed. Choose a plan to retry securely with Stripe.",
    billingExpired:
      "Your subscription has expired. Renew when you are ready; your owner workspace stays available in the meantime.",
    billingCancelled:
      "This subscription was cancelled. You can choose a plan again at any time.",
    billingAutoRenewOff:
      "Auto-renew is off. Your current access remains active until the end date.",
  };
}

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

function formatDate(value) {
  if (!value) return "--";

  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return value;
  }
}

function featureEntries(features) {
  if (!features || typeof features !== "object") return [];

  return Object.entries(features);
}

function formatDaysRemaining(value) {
  const days = Number(value || 0);

  if (!Number.isFinite(days)) {
    return 0;
  }

  return Math.max(0, Math.ceil(days));
}

function formatFeatureLabel(key, value) {
  const labels = {
    stories: "Stories enabled",
    analytics: "Analytics enabled",
    custom_branding: "Custom branding enabled",
    max_items: `Up to ${value} items`,
    max_categories: `Up to ${value} categories`,
    max_users: `Up to ${value} users`,
    max_stories: `Up to ${value} stories`,
  };

  if (labels[key]) {
    return labels[key];
  }

  const readable = String(key || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

  if (value === true) {
    return `${readable} enabled`;
  }

  if (value === false) {
    return `${readable} disabled`;
  }

  return `${readable}: ${value}`;
}

function shouldShowFeature(value) {
  if (value === true) return true;
  if (typeof value === "number") return value > 0;
  if (typeof value === "string") return value.trim() !== "" && value !== "false";

  return false;
}

export default function SubscriptionPage() {
  const {
    ready,
    loading,
    error: loadError,
    refreshError,
    run,
  } = usePageInitialFetch();
  const [subscription, setSubscription] = useState(null);
  const [plans, setPlans] = useState([]);
  const [savingPlanId, setSavingPlanId] = useState(null);
  const [cancellingAutoRenew, setCancellingAutoRenew] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState({
    type: null,
    plan: null,
  });

  const load = useCallback(
    async ({ silent = false } = {}) => {
      await run(
        async () => {
          const [subscriptionData, plansData] = await Promise.all([
            getCurrentSubscription(),
            getAvailablePlans(),
          ]);
          setSubscription(subscriptionData?.subscription || null);
          setPlans(plansData);
          try {
            await syncMe();
          } catch (e) {
            console.warn("Owner session / plan refresh (syncMe) failed:", e);
          }
        },
        { silent, fallbackMessage: "Unable to load subscription data." }
      );
    },
    [run]
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "1") {
      setMessage("Payment completed. Refreshing your subscription status...");
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (params.get("cancelled") === "1") {
      setError("Stripe checkout was cancelled. You can choose a plan again when ready.");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const businessMode = normalizeBusinessMode(
    getStoredRestaurant()?.business_mode
  );
  const copy = useMemo(
    () => getSubscriptionPageCopy(businessMode),
    [businessMode]
  );

  const status = subscription?.status || "none";
  const active = status === "active";
  const daysRemaining = formatDaysRemaining(subscription?.days_remaining);
  const paymentStatus = String(subscription?.payment_status || "").toLowerCase();
  const provider = String(subscription?.payment_provider || "").toLowerCase();
  const featureList = useMemo(
    () =>
      featureEntries(subscription?.plan?.features).filter(([, value]) =>
        shouldShowFeature(value)
      ),
    [subscription]
  );
  const billingNotice = useMemo(() => {
    if (paymentStatus === "failed") {
      return {
        tone: "red",
        text: copy.billingFailed,
      };
    }

    if (status === "expired") {
      return {
        tone: "red",
        text: copy.billingExpired,
      };
    }

    if (status === "cancelled") {
      return {
        tone: "amber",
        text: copy.billingCancelled,
      };
    }

    if (active && provider === "stripe" && subscription?.auto_renew === false) {
      return {
        tone: "amber",
        text: copy.billingAutoRenewOff,
      };
    }

    return null;
  }, [active, copy, paymentStatus, provider, status, subscription]);

  async function handleSubscribe(plan) {
    try {
      setSavingPlanId(plan.id);
      setMessage("");
      setError("");
      const result = await createStripeCheckoutSession(plan.id);
      if (result?.session_url) {
        window.location.href = result.session_url;
        return;
      }

      setError("Stripe checkout could not be started.");
    } catch (err) {
      console.error("Failed to subscribe:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to update subscription."
      );
    } finally {
      setSavingPlanId(null);
    }
  }

  async function handleCancelAutoRenew() {
    try {
      setCancellingAutoRenew(true);
      setMessage("");
      setError("");
      const result = await cancelSubscriptionAutoRenew();
      setSubscription(result?.subscription || subscription);
      setMessage(result?.message || "Auto-renew cancelled.");
      try {
        await syncMe();
      } catch (e) {
        console.warn("Owner session / plan refresh (syncMe) failed:", e);
      }
    } catch (err) {
      console.error("Failed to cancel auto-renew:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to cancel auto-renew."
      );
    } finally {
      setCancellingAutoRenew(false);
    }
  }

  if (loading) {
    return (
      <PageLoadingPanel
        title={copy.loadingTitle}
        message={copy.loadingMessage}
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

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={confirmState.type === "subscribe" && Boolean(confirmState.plan)}
        title={active ? "Extend plan" : "Upgrade plan"}
        message={
          confirmState.plan
            ? `${active ? "Extend" : "Upgrade to"} ${confirmState.plan.name}? If you already have active time, this will extend from your current expiry date.`
            : ""
        }
        confirmLabel={active ? "Extend plan" : "Upgrade"}
        busy={savingPlanId !== null}
        onCancel={() => setConfirmState({ type: null, plan: null })}
        onConfirm={async () => {
          if (!confirmState.plan) return;
          const plan = confirmState.plan;
          setConfirmState({ type: null, plan: null });
          await handleSubscribe(plan);
        }}
      />
      <ConfirmDialog
        open={confirmState.type === "auto_renew_cancel"}
        title="Cancel auto-renew"
        message="Cancel auto-renew for this subscription? Your current access remains active until the end date."
        confirmLabel="Cancel auto-renew"
        danger
        busy={cancellingAutoRenew}
        onCancel={() => setConfirmState({ type: null, plan: null })}
        onConfirm={async () => {
          setConfirmState({ type: null, plan: null });
          await handleCancelAutoRenew();
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
          {copy.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          {copy.pageTitle}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {copy.pageSubtitle}
        </p>
      </div>

      {message ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      ) : null}

      <PageRefreshErrorBanner message={refreshError} />

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

        <>
          <div
            className={`rounded-2xl border p-6 shadow-sm ${
              active
                ? "border-emerald-200 bg-emerald-50"
                : status === "expired"
                  ? "border-red-200 bg-red-50"
                  : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                  {copy.currentPlanLabel}
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  {subscription?.plan?.name || "Basic usage"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {active
                    ? `Your subscription expires on ${formatDate(subscription.end_date)}.`
                    : status === "expired"
                      ? copy.expiredBody
                      : copy.noPaidBody}
                </p>
              </div>

              <div className="rounded-2xl border border-white/70 bg-white px-5 py-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                  Status
                </p>
                <p className="mt-1 text-xl font-black capitalize text-slate-900">
                  {status}
                </p>
                {active ? (
                  <p className="mt-1 text-sm font-bold text-emerald-700">
                    {daysRemaining} days remaining
                  </p>
                ) : null}
                {subscription?.reminder_due ? (
                  <p className="mt-1 text-xs font-bold text-amber-700">
                    Renewal reminder active
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/70 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  Start Date
                </p>
                <p className="mt-1 text-sm font-black text-slate-900">
                  {formatDate(subscription?.start_date)}
                </p>
              </div>
              <div className="rounded-2xl border border-white/70 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  End Date
                </p>
                <p className="mt-1 text-sm font-black text-slate-900">
                  {formatDate(subscription?.end_date)}
                </p>
              </div>
              <div className="rounded-2xl border border-white/70 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  Payment
                </p>
                <p className="mt-1 text-sm font-black capitalize text-slate-900">
                  {subscription?.payment_status || "--"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/70 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  Provider
                </p>
                <p className="mt-1 text-sm font-black capitalize text-slate-900">
                  {subscription?.payment_provider || "--"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/70 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  Auto Renew
                </p>
                <p className="mt-1 text-sm font-black text-slate-900">
                  {subscription?.auto_renew ? "On" : "Off"}
                </p>
              </div>
            </div>

            {billingNotice ? (
              <div
                className={`mt-5 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                  billingNotice.tone === "red"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {billingNotice.text}
              </div>
            ) : null}

            {subscription?.auto_renew ? (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setConfirmState({ type: "auto_renew_cancel", plan: null })}
                  disabled={cancellingAutoRenew}
                  className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cancellingAutoRenew ? "Cancelling..." : "Cancel auto-renew"}
                </button>
              </div>
            ) : null}

            {featureList.length > 0 ? (
              <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {featureList.map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm shadow-sm"
                  >
                    <p className="font-black text-slate-900">
                      {formatFeatureLabel(key, value)}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black text-slate-900">
              {copy.availablePlansTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {copy.availablePlansIntro}
            </p>

            {plans.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No active plans are available yet.
              </div>
            ) : (
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-5"
                  >
                    <h3 className="text-lg font-black text-slate-900">
                      {plan.name}
                    </h3>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                              {formatMoney(
                                plan.price,
                                resolveCurrencyCode(
                                  plan.currency,
                                  subscription?.plan?.currency
                                )
                              )}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                      {plan.duration_days} days
                    </p>

                    <div className="mt-4 flex-1 space-y-2">
                      {featureEntries(plan.features)
                        .filter(([, value]) => shouldShowFeature(value))
                        .map(([key, value]) => (
                          <div
                            key={key}
                            className="rounded-2xl bg-white px-4 py-2 text-sm text-slate-600"
                          >
                            {formatFeatureLabel(key, value)}
                          </div>
                        ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmState({ type: "subscribe", plan })}
                      disabled={savingPlanId === plan.id}
                      className="ui-btn ui-btn--primary mt-5 w-full justify-center font-extrabold"
                    >
                      {savingPlanId === plan.id
                        ? "Opening Stripe..."
                        : active
                          ? copy.ctaActive
                          : copy.ctaInactive}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
    </div>
  );
}

