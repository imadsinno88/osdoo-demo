import { useEffect, useMemo, useState } from "react";
import VerifiedBadge from "../../components/VerifiedBadge";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import { usePageInitialFetch } from "../../hooks/usePageInitialFetch";
import {
  PageErrorPanel,
  PageLoadingPanel,
  PageRefreshErrorBanner,
} from "../../components/PageLoadState";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getLoadErrorMessage } from "../../utils/loadErrors";
import {
  createRestaurant,
  deleteRestaurant,
  getAdminRestaurantDetails,
  getAdminRestaurants,
  getPlans,
  toggleRestaurant,
  updateAdminStoreBannerStatus,
  updateAdminStoreSectionStatus,
  updateRestaurant,
  updateRestaurantApproval,
  updateRestaurantFeatureOverrides,
  updateRestaurantPlan,
  verifyRestaurant,
} from "../../services/adminService";
import { hasFeature } from "../../utils/planAccess";
import { getAdminPlatformSettings } from "../../services/platformSettingsService";
import {
  BUSINESS_MODES,
  STORE_TYPE_OPTIONS,
  getBusinessModeLabel,
  normalizeBusinessMode,
} from "../../utils/businessMode";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import { normalizeMediaUrl } from "../../utils/mediaUrl";

const BUSINESS_FEATURE_OVERRIDES = [
  { key: "analytics", label: "Analytics" },
  { key: "campaigns", label: "Campaigns" },
  { key: "pos", label: "POS" },
  { key: "stories", label: "Stories" },
  { key: "customers_export", label: "Export" },
  { key: "smart_ranking", label: "Smart ranking" },
];

const defaultForm = {
  name: "",
  slug: "",
  email: "",
  phone: "",
  owner_name: "",
  owner_email: "",
  owner_phone: "",
  owner_password: "",
  owner_password_confirmation: "",
  is_active: true,
  is_verified: false,

  /** Empty until the admin explicitly chooses a mode (create flow). */
  business_mode: "",
  store_type: "",
  store_type_custom: "",

  // Marketplace flags — editable only in this Super Admin modal.
  is_featured: false,
  is_sponsored: false,
  listing_priority: 0,
  featured_until: "",
  sponsored_until: "",

  // Phase 1 listing display data — admin-controlled, shown on Discover cards.
  price_level: "",
  marketplace_tags: "",
  discount_percent: "",
  promo_label: "",
  has_free_delivery: false,
  commission_percentage: "",
};

const BUSINESS_MODE_SELECT_OPTIONS = [
  { value: BUSINESS_MODES.RESTAURANT, label: "Restaurant" },
  { value: BUSINESS_MODES.GROCERY, label: "Grocery" },
  { value: BUSINESS_MODES.STORE, label: "Store" },
  { value: BUSINESS_MODES.HYBRID, label: "Hybrid" },
];

/** True when the form holds an explicit mode (not the empty pre-selection). */
function isExplicitBusinessMode(value) {
  const v = String(value ?? "").trim().toLowerCase();
  return (
    v === BUSINESS_MODES.RESTAURANT ||
    v === BUSINESS_MODES.GROCERY ||
    v === BUSINESS_MODES.STORE ||
    v === BUSINESS_MODES.HYBRID
  );
}

/**
 * Convert an ISO-8601 timestamp (what the API returns) into the
 * value an <input type="datetime-local"> expects: `YYYY-MM-DDTHH:mm`.
 * Returns '' for null / invalid so the input stays empty instead of
 * showing "Invalid Date".
 */
function isoToLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Return the datetime-local value back to an ISO string or null. */
function localInputToIso(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100/80";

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

function getErrorMessage(error, fallback) {
  return getLoadErrorMessage(error, fallback);
}

function getFormFromRestaurant(restaurant) {
  if (!restaurant) {
    return { ...defaultForm };
  }

  return {
    name: restaurant.name || "",
    slug: restaurant.slug || "",
    email: restaurant.email || "",
    phone: restaurant.phone || "",
    owner_name:
      restaurant.owner_name && restaurant.owner_name !== "Unassigned"
        ? restaurant.owner_name
        : "",
    owner_email: restaurant.owner_email || "",
    owner_phone: "",
    owner_password: "",
    owner_password_confirmation: "",
    is_active: Boolean(restaurant.is_active),
    is_verified: Boolean(restaurant.is_verified),
    is_featured: Boolean(restaurant.is_featured),
    is_sponsored: Boolean(restaurant.is_sponsored),
    listing_priority: Number.isFinite(Number(restaurant.listing_priority))
      ? Number(restaurant.listing_priority)
      : 0,
    featured_until: isoToLocalInput(restaurant.featured_until),
    sponsored_until: isoToLocalInput(restaurant.sponsored_until),

    business_mode: normalizeBusinessMode(restaurant.business_mode),
    store_type: restaurant.store_type ? String(restaurant.store_type) : "",
    store_type_custom: restaurant.store_type_custom
      ? String(restaurant.store_type_custom)
      : "",

    // Phase 1 listing display data.
    price_level: restaurant.price_level != null ? String(restaurant.price_level) : "",
    marketplace_tags: Array.isArray(restaurant.marketplace_tags)
      ? restaurant.marketplace_tags.join(", ")
      : typeof restaurant.marketplace_tags === "string"
      ? restaurant.marketplace_tags
      : "",
    discount_percent:
      restaurant.discount_percent != null ? String(restaurant.discount_percent) : "",
    promo_label: restaurant.promo_label || "",
    has_free_delivery: Boolean(restaurant.has_free_delivery),
    commission_percentage:
      restaurant.commission_percentage != null
        ? String(restaurant.commission_percentage)
        : "",
  };
}

function cleanNullable(value) {
  const cleaned = String(value || "").trim();
  return cleaned || "";
}

function buildPayload(form, mode) {
  const priorityNumber = Number(form.listing_priority);

  const payload = {
    name: cleanNullable(form.name),
    slug: cleanNullable(form.slug),
    email: cleanNullable(form.email),
    phone: cleanNullable(form.phone),
    owner_name: cleanNullable(form.owner_name),
    owner_email: cleanNullable(form.owner_email),
    is_active: Boolean(form.is_active),
    is_verified: Boolean(form.is_verified),

    // Marketplace flags travel in the same payload — backend is
    // schema-guarded so environments without the migration simply
    // drop the unknown keys.
    is_featured: Boolean(form.is_featured),
    is_sponsored: Boolean(form.is_sponsored),
    listing_priority: Number.isFinite(priorityNumber) ? priorityNumber : 0,
    featured_until: localInputToIso(form.featured_until),
    sponsored_until: localInputToIso(form.sponsored_until),
  };

  if (mode === "create") {
    payload.owner_password = form.owner_password;
    payload.owner_password_confirmation = form.owner_password_confirmation;
    payload.owner_phone = cleanNullable(form.owner_phone);
  }

  const priceLevelNumber = Number(form.price_level);
  payload.price_level =
    form.price_level !== "" &&
    Number.isFinite(priceLevelNumber) &&
    priceLevelNumber >= 1 &&
    priceLevelNumber <= 4
      ? Math.trunc(priceLevelNumber)
      : null;

  const rawTags = String(form.marketplace_tags || "").trim();
  payload.marketplace_tags = rawTags
    ? rawTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10)
    : null;

  const discountNum = Number(form.discount_percent);
  payload.discount_percent =
    form.discount_percent !== "" && Number.isFinite(discountNum) && discountNum >= 0
      ? Math.min(100, Math.max(0, Math.round(discountNum)))
      : null;

  const rawPromo = String(form.promo_label || "").trim();
  payload.promo_label = rawPromo || null;

  payload.has_free_delivery = Boolean(form.has_free_delivery);

  const bm = normalizeBusinessMode(form.business_mode);
  payload.commission_percentage =
    bm !== BUSINESS_MODES.RESTAURANT &&
    form.commission_percentage !== "" &&
    Number.isFinite(Number(form.commission_percentage))
      ? Math.max(0, Math.min(100, Number(form.commission_percentage)))
      : null;

  payload.business_mode = bm;
  if (bm === BUSINESS_MODES.STORE) {
    payload.store_type = form.store_type || null;
    payload.store_type_custom =
      form.store_type === "other"
        ? String(form.store_type_custom || "").trim() || null
        : null;
  } else {
    payload.store_type = null;
    payload.store_type_custom = null;
  }

  return payload;
}

function PlanBadge({ subscription }) {
  const status = String(subscription?.status || "none").toLowerCase();
  const displayLabel = subscription?.plan?.name || "No plan";
  const badgeClass =
    status === "active"
      ? "border-teal-200/90 bg-teal-50 text-teal-800"
      : status === "expired"
        ? "border-red-100 bg-red-50/90 text-red-700"
        : "border-slate-200/90 bg-slate-50 text-slate-600";

  return (
    <span
      className={`inline-flex max-w-[10rem] items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${badgeClass}`}
      title={`${displayLabel} · ${status}`}
    >
      {displayLabel}
      <span className="ml-1 font-semibold normal-case text-slate-500">
        ·{status}
      </span>
    </span>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
        active
          ? "border-teal-200 bg-teal-50 text-teal-800"
          : "border-slate-200 bg-slate-100 text-slate-600"
      }`}
    >
      {active ? "Active" : "Disabled"}
    </span>
  );
}

function normalizeApprovalStatus(raw) {
  const v = String(raw || "approved").toLowerCase();
  if (v === "pending" || v === "rejected") {
    return v;
  }
  return "approved";
}

function approvalSortRank(status) {
  const s = normalizeApprovalStatus(status);
  if (s === "pending") {
    return 0;
  }
  if (s === "approved") {
    return 1;
  }
  return 2;
}

function isPaidPlanRestaurant(restaurant) {
  const sub = restaurant?.subscription;
  const plan = restaurant?.current_plan || sub?.plan;
  const price = Number(plan?.price ?? 0);
  const st = String(
    sub?.status || restaurant?.subscription_status || ""
  ).toLowerCase();
  if (price > 0 && (st === "active" || st === "trialing")) {
    return true;
  }
  return false;
}

/** Subscriptions the API reports as current access (active / trialing). */
function hasActiveSubscription(restaurant) {
  const st = String(
    restaurant?.subscription_status ||
      restaurant?.subscription?.status ||
      "none"
  ).toLowerCase();
  return st === "active" || st === "trialing";
}

/**
 * Had a subscription row that is no longer active (expired, ended, past end, cancelled).
 * No subscription record → not “expired” (use “no active plan” instead).
 */
function isSubscriptionExpiredState(restaurant) {
  if (hasActiveSubscription(restaurant) || !restaurant?.subscription) {
    return false;
  }
  const st = String(
    restaurant?.subscription_status ||
      restaurant?.subscription?.status ||
      "none"
  ).toLowerCase();
  if (st === "expired" || st === "ended") {
    return true;
  }
  if (st === "canceled" || st === "cancelled") {
    return true;
  }
  const endRaw =
    restaurant?.subscription?.end_date || restaurant?.subscription_end;
  if (endRaw) {
    const t = new Date(endRaw).getTime();
    if (!Number.isNaN(t) && t < Date.now()) {
      return true;
    }
  }
  return st === "expired";
}

function hasNoActivePlan(restaurant) {
  return !hasActiveSubscription(restaurant);
}

function matchesFilters(
  restaurant,
  { approval, plan, businessMode, subscriptionHealth }
) {
  if (subscriptionHealth === "expired") {
    if (!isSubscriptionExpiredState(restaurant)) {
      return false;
    }
  } else if (subscriptionHealth === "no_active") {
    if (hasActiveSubscription(restaurant)) {
      return false;
    }
  }

  const a = normalizeApprovalStatus(restaurant.approval_status);
  if (approval !== "all" && a !== approval) {
    return false;
  }
  if (plan !== "all") {
    const paid = isPaidPlanRestaurant(restaurant);
    if (plan === "paid" && !paid) {
      return false;
    }
    if (plan === "free" && paid) {
      return false;
    }
  }
  if (businessMode !== "all") {
    const bm = normalizeBusinessMode(restaurant.business_mode);
    if (bm !== businessMode) {
      return false;
    }
  }
  return true;
}

function sortRestaurantsForDisplay(list) {
  return [...list].sort((x, y) => {
    const d =
      approvalSortRank(x.approval_status) - approvalSortRank(y.approval_status);
    if (d !== 0) {
      return d;
    }
    const tx = new Date(x.created_at || 0).getTime();
    const ty = new Date(y.created_at || 0).getTime();
    return ty - tx;
  });
}

function ApprovalStatusBadge({ status }) {
  const s = normalizeApprovalStatus(status);
  const label =
    s === "pending" ? "Pending" : s === "rejected" ? "Rejected" : "Approved";
  const style =
    s === "pending"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : s === "rejected"
        ? "border-red-100 bg-red-50/90 text-red-800"
        : "border-emerald-200/90 bg-emerald-50 text-emerald-800";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style}`}
    >
      {label}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  tone = "slate",
  onClick,
  title,
  isActive = false,
  focusRing = "focus:ring-amber-400/40",
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-200/80 bg-emerald-50/80 text-emerald-800"
      : tone === "red"
        ? "border-slate-200/80 bg-slate-50 text-slate-800"
        : tone === "cyan"
          ? "border-teal-200/80 bg-teal-50/70 text-teal-900"
          : tone === "amber"
            ? "border-amber-300/90 bg-amber-50/95 text-amber-950 ring-1 ring-amber-200/70"
            : tone === "rose"
              ? "border-rose-200/90 bg-rose-50/95 text-rose-950 ring-1 ring-rose-200/50"
              : tone === "orange"
                ? "border-orange-200/90 bg-orange-50/90 text-orange-950 ring-1 ring-orange-200/60"
            : "border-slate-200/80 bg-white text-slate-900";

  const inner = (
    <>
      <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
    </>
  );

  const activeRing = isActive
    ? "ring-2 ring-offset-1 ring-slate-900/20 ring-offset-slate-50/80"
    : "";

  if (onClick) {
    return (
      <button
        type="button"
        title={title || label}
        onClick={onClick}
        className={`rounded-2xl border p-3.5 text-left shadow-sm transition hover:brightness-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-0 ${focusRing} ${toneClass} ${activeRing} w-full`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={`rounded-2xl border p-3.5 shadow-sm ${toneClass} ${activeRing}`}>
      {inner}
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        placeholder={placeholder}
        className={inputClass}
      />
    </label>
  );
}

function ToggleField({ label, description, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <span>
        <span className="block text-sm font-black text-slate-900">{label}</span>
        <span className="mt-1 block text-xs font-medium text-slate-500">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
      />
    </label>
  );
}

function RestaurantModal({
  mode,
  form,
  error,
  saving,
  onChange,
  onClose,
  onSubmit,
  platformName,
}) {
  const isCreate = mode === "create";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-600">
              {platformName} Admin
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900">
              {isCreate ? "Add business" : "Edit business"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Manage business profile, owner details, and status.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn--secondary"
          >
            Close
          </button>
        </div>

        {error ? (
          <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        ) : null}

        <form className="mt-6 space-y-5" onSubmit={onSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              label="Business name"
              value={form.name}
              required
              onChange={(value) => onChange("name", value)}
            />

            <FormField
              label="Slug"
              value={form.slug}
              placeholder="Auto-generated if empty"
              onChange={(value) => onChange("slug", value)}
            />

            <FormField
              label="Business email"
              type="email"
              value={form.email}
              onChange={(value) => onChange("email", value)}
            />

            <FormField
              label="Phone"
              value={form.phone}
              onChange={(value) => onChange("phone", value)}
            />

            <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                Business type
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Choose the operating model for this business. It controls owner dashboard
                features and the correct storefront (restaurant, grocery, retail, or
                combined). {isCreate ? "Required when adding a new business." : null}
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <label className="space-y-2 md:col-span-2">
                  <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                    Business mode
                  </span>
                  <select
                    value={form.business_mode}
                    onChange={(e) => onChange("business_mode", e.target.value)}
                    className={inputClass}
                    required={isCreate}
                    aria-required={isCreate}
                  >
                    {isCreate ? (
                      <option value="">Select business type</option>
                    ) : null}
                    {BUSINESS_MODE_SELECT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                {form.business_mode === BUSINESS_MODES.STORE ? (
                  <>
                    <p className="text-xs text-slate-500 md:col-span-2">
                      {isCreate
                        ? "Select a store category. Required for store businesses."
                        : 'Categorize this store for your records. If you pick "Other", describe it below.'}
                    </p>
                    <label className="space-y-2 md:col-span-2">
                      <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                        Store type
                        {isCreate ? " *" : null}
                      </span>
                      <select
                        value={form.store_type || ""}
                        onChange={(e) => onChange("store_type", e.target.value)}
                        className={inputClass}
                        required={isCreate}
                        aria-required={isCreate}
                      >
                        <option value="">
                          {isCreate ? "Select a category" : "Unchanged / optional"}
                        </option>
                        {STORE_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {form.store_type === "other" ? (
                      <label className="space-y-2 md:col-span-2">
                        <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                          Specify store type
                        </span>
                        <input
                          type="text"
                          value={form.store_type_custom}
                          onChange={(e) =>
                            onChange("store_type_custom", e.target.value)
                          }
                          className={inputClass}
                          placeholder="e.g. bookstore, pet supplies"
                          autoComplete="off"
                        />
                      </label>
                    ) : null}
                  </>
                ) : null}

                {isExplicitBusinessMode(form.business_mode) &&
                form.business_mode !== BUSINESS_MODES.RESTAURANT ? (
                  <label className="space-y-2 md:col-span-2">
                    <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                      Grocery / store commission %
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.commission_percentage}
                      onChange={(e) =>
                        onChange("commission_percentage", e.target.value)
                      }
                      className={inputClass}
                      placeholder="Optional platform commission"
                    />
                    <span className="block text-xs leading-relaxed text-slate-500">
                      Optional platform commission for grocery, store, and hybrid businesses. This stores the rate safely for admin monetization control without changing checkout behavior.
                    </span>
                  </label>
                ) : null}
              </div>
            </div>

            <div className="md:col-span-2 space-y-4 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:p-5">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-900/80">
                  Owner account
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {isCreate
                    ? "Required when creating a new business. The owner can sign in immediately with this email and password."
                    : "Update the primary owner’s display name and email. Password changes are not managed here."}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  label="Owner name"
                  value={form.owner_name}
                  required={isCreate}
                  onChange={(value) => onChange("owner_name", value)}
                />
                <FormField
                  label="Owner email"
                  type="email"
                  value={form.owner_email}
                  required={isCreate}
                  onChange={(value) => onChange("owner_email", value)}
                />
                {isCreate ? (
                  <FormField
                    label="Owner phone"
                    value={form.owner_phone}
                    placeholder="Optional"
                    onChange={(value) => onChange("owner_phone", value)}
                  />
                ) : null}
                {isCreate ? (
                  <>
                    <FormField
                      label="Password"
                      type="password"
                      value={form.owner_password}
                      placeholder="Min. 8 characters"
                      onChange={(value) => onChange("owner_password", value)}
                      required
                    />
                    <FormField
                      label="Confirm password"
                      type="password"
                      value={form.owner_password_confirmation}
                      placeholder="Re-enter password"
                      onChange={(value) => onChange("owner_password_confirmation", value)}
                      required
                    />
                  </>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 md:col-span-2">
              Subscription plans are managed through the real plans and
              subscriptions system. Legacy plan switching is disabled here to
              avoid fake plan changes.
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleField
              label="Active"
              description="Allows this business to accept orders and operate on the platform."
              checked={form.is_active}
              onChange={(value) => onChange("is_active", value)}
            />

            <ToggleField
              label="Verified"
              description={`Controls the ${platformName} verification badge.`}
              checked={form.is_verified}
              onChange={(value) => onChange("is_verified", value)}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-600">
                  Marketplace Controls
                </p>
                <h4 className="mt-1 text-base font-black text-slate-900">
                  Super Admin only
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  These flags drive the public marketplace listing. Owners
                  cannot change them from their own dashboard.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <ToggleField
                label="Featured"
                description="Shows this business in the Featured places section."
                checked={form.is_featured}
                onChange={(value) => onChange("is_featured", value)}
              />

              <ToggleField
                label="Sponsored"
                description="Shows this business in the Sponsored banner."
                checked={form.is_sponsored}
                onChange={(value) => onChange("is_sponsored", value)}
              />
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                  Featured Until
                </span>
                <input
                  type="datetime-local"
                  value={form.featured_until}
                  onChange={(event) =>
                    onChange("featured_until", event.target.value)
                  }
                  className={inputClass}
                />
                <span className="block text-[11px] font-medium text-slate-500">
                  Leave empty for unlimited.
                </span>
              </label>

              <label className="space-y-2">
                <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                  Sponsored Until
                </span>
                <input
                  type="datetime-local"
                  value={form.sponsored_until}
                  onChange={(event) =>
                    onChange("sponsored_until", event.target.value)
                  }
                  className={inputClass}
                />
                <span className="block text-[11px] font-medium text-slate-500">
                  Leave empty for unlimited.
                </span>
              </label>
            </div>

            <div className="mt-3">
              <label className="space-y-2">
                <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                  Listing Priority
                </span>
                <input
                  type="number"
                  step="1"
                  value={form.listing_priority}
                  onChange={(event) =>
                    onChange("listing_priority", event.target.value)
                  }
                  className={inputClass}
                />
                <span className="block text-[11px] font-medium text-slate-500">
                  Higher numbers appear first. Default is 0.
                </span>
              </label>
            </div>

            <div className="mt-5 border-t border-slate-200 pt-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Listing display data
              </p>
              <p className="mt-1 mb-4 text-xs leading-relaxed text-slate-500">
                Shown on Discover cards when the corresponding Admin Public
                Marketplace toggles are on. Leave fields empty to hide them.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                    Price level
                  </span>
                  <select
                    value={form.price_level}
                    onChange={(e) => onChange("price_level", e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Not set</option>
                    <option value="1">$ — Budget</option>
                    <option value="2">$$ — Moderate</option>
                    <option value="3">$$$ — Premium</option>
                    <option value="4">$$$$ — Luxury</option>
                  </select>
                  <span className="block text-[11px] font-medium text-slate-500">
                    Controlled manually for Discover card display.
                  </span>
                </label>

                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                    Discount %
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={form.discount_percent}
                    onChange={(e) => onChange("discount_percent", e.target.value)}
                    placeholder="e.g. 20"
                    className={inputClass}
                  />
                  <span className="block text-[11px] font-medium text-slate-500">
                    0–100. Empty = no discount badge.
                  </span>
                </label>

                <label className="space-y-2 sm:col-span-2">
                  <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                    Promo label
                  </span>
                  <input
                    type="text"
                    value={form.promo_label}
                    onChange={(e) => onChange("promo_label", e.target.value)}
                    placeholder="e.g. Free delivery this weekend"
                    maxLength={120}
                    className={inputClass}
                  />
                  <span className="block text-[11px] font-medium text-slate-500">
                    Shown on the deals carousel. Empty = not included in deals.
                  </span>
                </label>

                <label className="space-y-2 sm:col-span-2">
                  <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                    Marketplace tags
                  </span>
                  <input
                    type="text"
                    value={form.marketplace_tags}
                    onChange={(e) => onChange("marketplace_tags", e.target.value)}
                    placeholder="e.g. pizza, family-friendly, late-night"
                    className={inputClass}
                  />
                  <span className="block text-[11px] font-medium text-slate-500">
                    Comma-separated. Up to 8 tags shown on listing cards.
                  </span>
                </label>
              </div>

              <div className="mt-3">
                <ToggleField
                  label="Free delivery"
                  description="Shows a Free Delivery badge on this listing in the deals carousel."
                  checked={form.has_free_delivery}
                  onChange={(value) => onChange("has_free_delivery", value)}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn--secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ui-btn ui-btn--primary font-bold"
            >
              {saving
                ? "Saving..."
                : isCreate
                  ? "Create business"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModerationToggle({
  label,
  active,
  busy = false,
  onToggle,
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
        active
          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      } disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {busy ? "Saving…" : label}
    </button>
  );
}

function DetailBannerCard({ banner, busy, onToggle }) {
  const imageUrl = normalizeMediaUrl(banner.image_url || banner.image_path || "");

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={banner.title || "Store banner"}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
              Banner
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-black text-slate-900">
              {banner.title || "Untitled banner"}
            </p>
            <StatusBadge active={banner.is_active} />
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {String(banner.placement || "")
              .replace(/_/g, " ")
              .replace(/\b\w/g, (char) => char.toUpperCase())}
            {banner.store_section_title ? ` · ${banner.store_section_title}` : ""}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Sort {banner.sort_order ?? 0}
            {banner.starts_at ? ` · starts ${formatDate(banner.starts_at)}` : ""}
            {banner.ends_at ? ` · ends ${formatDate(banner.ends_at)}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <ModerationToggle
          label={banner.is_active ? "Disable banner" : "Enable banner"}
          active={banner.is_active}
          busy={busy}
          onToggle={onToggle}
        />
      </div>
    </div>
  );
}

function DetailSectionCard({ section, busy, onToggle }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-black text-slate-900">{section.title}</p>
        <StatusBadge active={section.is_active} />
      </div>
      {section.subtitle ? (
        <p className="mt-1 text-sm text-slate-500">{section.subtitle}</p>
      ) : null}
      <p className="mt-2 text-xs font-semibold text-slate-500">
        {String(section.source_type || "manual")
          .replace(/_/g, " ")
          .replace(/\b\w/g, (char) => char.toUpperCase())}
        {" · "}
        {String(section.type || "items")
          .replace(/_/g, " ")
          .replace(/\b\w/g, (char) => char.toUpperCase())}
        {section.marketplace_category_name
          ? ` · ${section.marketplace_category_name}`
          : ""}
      </p>
      <p className="mt-1 text-[11px] text-slate-400">
        Sort {section.sort_order ?? 0}
        {" · "}
        Items {section.manual_items_count ?? 0}
      </p>
      <div className="mt-3 flex justify-end">
        <ModerationToggle
          label={section.is_active ? "Disable section" : "Enable section"}
          active={section.is_active}
          busy={busy}
          onToggle={onToggle}
        />
      </div>
    </div>
  );
}

function RestaurantDetailsModal({
  restaurant,
  payload,
  loading,
  error,
  busyKey,
  onClose,
  onToggleBanner,
  onToggleSection,
}) {
  const details = payload?.details || {};
  const banners = Array.isArray(details.banners) ? details.banners : [];
  const sections = Array.isArray(details.sections) ? details.sections : [];
  const currentRestaurant = payload?.restaurant || restaurant;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-600">
              Store details
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900">
              {currentRestaurant?.name || "Business"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Admin moderation for storefront content, plan status, and activation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn--secondary"
          >
            Close
          </button>
        </div>

        {loading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-10 text-center text-sm font-semibold text-slate-500">
            Loading store details…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 md:grid-cols-4">
              <SummaryCard
                label="Business Mode"
                value={getBusinessModeLabel(currentRestaurant?.business_mode)}
                tone="cyan"
              />
              <SummaryCard
                label="Plan"
                value={currentRestaurant?.current_plan?.name || "No plan"}
                tone="slate"
              />
              <SummaryCard
                label="Status"
                value={currentRestaurant?.is_active ? "Active" : "Suspended"}
                tone={currentRestaurant?.is_active ? "emerald" : "red"}
              />
              <SummaryCard
                label="Orders"
                value={currentRestaurant?.orders_count ?? 0}
                tone="slate"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                      Store banners
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Moderate public grocery/store banners without deleting data.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {banners.length}
                  </span>
                </div>
                {banners.length > 0 ? (
                  <div className="space-y-3">
                    {banners.map((banner) => (
                      <DetailBannerCard
                        key={banner.id}
                        banner={banner}
                        busy={busyKey === `banner:${banner.id}`}
                        onToggle={() => onToggleBanner(banner)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center text-sm font-semibold text-slate-500">
                    This store has no grocery/store banners yet.
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                      Homepage sections
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Enable or disable dynamic storefront sections safely.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {sections.length}
                  </span>
                </div>
                {sections.length > 0 ? (
                  <div className="space-y-3">
                    {sections.map((section) => (
                      <DetailSectionCard
                        key={section.id}
                        section={section}
                        busy={busyKey === `section:${section.id}`}
                        onToggle={() => onToggleSection(section)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center text-sm font-semibold text-slate-500">
                    This store has no grocery/store sections yet.
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminRestaurantsPage() {
  const { platformName } = usePlatformBranding();
  const [adminSettings, setAdminSettings] = useState({
    show_admin_restaurants_total: true,
    show_admin_restaurants_active: true,
    show_admin_restaurants_disabled: true,
    show_admin_restaurants_verified: true,
  });
  const {
    ready,
    loading: loadInitial,
    error: loadError,
    refreshError: loadRefreshError,
    run: runLoad,
  } = usePageInitialFetch();
  const [actionError, setActionError] = useState("");
  const [restaurants, setRestaurants] = useState([]);
  const [message, setMessage] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [formError, setFormError] = useState("");
  const [planCatalog, setPlanCatalog] = useState([]);
  const [filterApproval, setFilterApproval] = useState("all");
  const [filterPlan, setFilterPlan] = useState("all");
  const [filterBusinessMode, setFilterBusinessMode] = useState("all");
  const [filterSubscriptionHealth, setFilterSubscriptionHealth] = useState(
    "all"
  );
  const [deleteTargetRestaurant, setDeleteTargetRestaurant] = useState(null);
  const [detailRestaurant, setDetailRestaurant] = useState(null);
  const [detailPayload, setDetailPayload] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  async function loadRestaurants({ silent = false } = {}) {
    await runLoad(
      async () => {
        setActionError("");
        const [data, settings, plans] = await Promise.all([
          getAdminRestaurants(),
          getAdminPlatformSettings().catch((err) => {
            console.warn("Failed to load admin platform settings:", err);
            return null;
          }),
          getPlans().catch((err) => {
            console.warn("Failed to load plans:", err);
            return [];
          }),
        ]);
        setRestaurants(Array.isArray(data) ? data : []);
        setPlanCatalog(Array.isArray(plans) ? plans : []);
        if (settings) {
          setAdminSettings({
            show_admin_restaurants_total:
              settings.show_admin_restaurants_total !== false,
            show_admin_restaurants_active:
              settings.show_admin_restaurants_active !== false,
            show_admin_restaurants_disabled:
              settings.show_admin_restaurants_disabled !== false,
            show_admin_restaurants_verified:
              settings.show_admin_restaurants_verified !== false,
          });
        }
      },
      { silent, fallbackMessage: "Unable to load businesses." }
    );
  }

  useEffect(() => {
    loadRestaurants();
  }, []);

  useEffect(() => {
    function refreshSettings() {
      getAdminPlatformSettings()
        .then((settings) => {
          setAdminSettings({
            show_admin_restaurants_total:
              settings.show_admin_restaurants_total !== false,
            show_admin_restaurants_active:
              settings.show_admin_restaurants_active !== false,
            show_admin_restaurants_disabled:
              settings.show_admin_restaurants_disabled !== false,
            show_admin_restaurants_verified:
              settings.show_admin_restaurants_verified !== false,
          });
        })
        .catch((err) => {
          console.warn("Failed to refresh admin business stat visibility settings:", err);
        });
    }

    window.addEventListener("focus", refreshSettings);

    return () => {
      window.removeEventListener("focus", refreshSettings);
    };
  }, []);

  function openCreateModal() {
    setModalMode("create");
    setSelectedRestaurant(null);
    setForm(getFormFromRestaurant(null));
    setFormError("");
    setMessage("");
    setActionError("");
  }

  function openEditModal(restaurant) {
    setModalMode("edit");
    setSelectedRestaurant(restaurant);
    setForm(getFormFromRestaurant(restaurant));
    setFormError("");
    setMessage("");
    setActionError("");
  }

  function closeModal() {
    setModalMode(null);
    setSelectedRestaurant(null);
    setForm(getFormFromRestaurant(null));
    setFormError("");
  }

  function closeDetailsModal() {
    setDetailRestaurant(null);
    setDetailPayload(null);
    setDetailLoading(false);
    setDetailError("");
  }

  function updateForm(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "business_mode" && value !== BUSINESS_MODES.STORE) {
        next.store_type = "";
        next.store_type_custom = "";
      }
      if (field === "store_type" && value !== "other") {
        next.store_type_custom = "";
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setActionLoadingId("form");
      setFormError("");
      setActionError("");
      setMessage("");

      if (!isExplicitBusinessMode(form.business_mode)) {
        setFormError("Please select a business type before saving.");
        return;
      }

      const bm = normalizeBusinessMode(form.business_mode);

      if (modalMode === "create") {
        if (!String(form.owner_name || "").trim()) {
          setFormError("Owner name is required.");
          return;
        }
        if (!String(form.owner_email || "").trim()) {
          setFormError("Owner email is required.");
          return;
        }
        const pw = String(form.owner_password || "");
        const pwc = String(form.owner_password_confirmation || "");
        if (pw.length < 8) {
          setFormError("Owner password must be at least 8 characters.");
          return;
        }
        if (pw !== pwc) {
          setFormError("Password and confirmation do not match.");
          return;
        }
        if (bm === BUSINESS_MODES.STORE && !String(form.store_type || "").trim()) {
          setFormError("Please select a store type for store businesses.");
          return;
        }
      }

      if (
        bm === BUSINESS_MODES.STORE &&
        form.store_type === "other" &&
        !String(form.store_type_custom || "").trim()
      ) {
        setFormError('Please specify the store type when "Other" is selected.');
        return;
      }

      const payload = buildPayload(form, modalMode);

      if (modalMode === "create") {
        const response = await createRestaurant(payload);
        setMessage(response?.message || "Business created successfully.");
      }

      if (modalMode === "edit" && selectedRestaurant) {
        const response = await updateRestaurant(selectedRestaurant.id, payload);
        setMessage(response?.message || "Business updated successfully.");
      }

      closeModal();
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setFormError(getErrorMessage(err, "Failed to save business."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleDelete(restaurant) {
    try {
      setActionLoadingId(restaurant.id);
      setActionError("");
      setMessage("");
      const response = await deleteRestaurant(restaurant.id);
      setMessage(response?.message || "Business deleted successfully.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(getErrorMessage(err, "Failed to delete business."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleAssignPlan(restaurant, planId) {
    if (!restaurant?.id || !planId) return;
    const sub = restaurant.subscription || null;
    const currentId = sub?.plan_id ?? restaurant.current_plan?.id;
    if (String(currentId) === String(planId)) {
      return;
    }

    try {
      setActionLoadingId(`plan:${restaurant.id}`);
      setActionError("");
      setMessage("");
      const res = await updateRestaurantPlan(restaurant.id, planId);
      setMessage(res?.message || "Plan updated.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(getErrorMessage(err, "Failed to assign plan."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleToggle(id) {
    try {
      setActionLoadingId(id);
      setActionError("");
      setMessage("");
      const response = await toggleRestaurant(id);
      setMessage(response?.message || "Business status updated.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(getErrorMessage(err, "Failed to update business."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleVerify(id) {
    try {
      setActionLoadingId(id);
      setActionError("");
      setMessage("");
      const response = await verifyRestaurant(id);
      setMessage(response?.message || "Verification updated.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(
        getErrorMessage(err, "Failed to update verification.")
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleApproval(id, nextStatus) {
    try {
      setActionLoadingId(id);
      setActionError("");
      setMessage("");
      const response = await updateRestaurantApproval(id, nextStatus);
      setMessage(response?.message || "Approval status updated.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(
        getErrorMessage(err, "Failed to update business approval.")
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleFeatureOverrideClick(restaurant, key) {
    const current = hasFeature(restaurant, key);
    try {
      setActionLoadingId(`fo:${restaurant.id}`);
      setActionError("");
      setMessage("");
      await updateRestaurantFeatureOverrides(restaurant.id, {
        feature_overrides: { [key]: !current },
      });
      setMessage("Feature override updated.");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(
        getErrorMessage(err, "Failed to update feature override.")
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleClearFeatureOverrides(restaurant) {
    try {
      setActionLoadingId(`fo:${restaurant.id}`);
      setActionError("");
      setMessage("");
      await updateRestaurantFeatureOverrides(restaurant.id, {
        feature_overrides: null,
      });
      setMessage("Feature overrides cleared (plan features apply).");
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(
        getErrorMessage(err, "Failed to clear feature overrides.")
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleViewDetails(restaurant) {
    try {
      setDetailRestaurant(restaurant);
      setDetailPayload(null);
      setDetailError("");
      setDetailLoading(true);
      const response = await getAdminRestaurantDetails(restaurant.id);
      setDetailPayload(response || null);
    } catch (err) {
      console.error(err);
      setDetailError(getErrorMessage(err, "Failed to load store details."));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleToggleBannerStatus(banner) {
    if (!detailRestaurant?.id || !banner?.id) return;

    try {
      setActionLoadingId(`banner:${banner.id}`);
      setActionError("");
      setMessage("");
      const response = await updateAdminStoreBannerStatus(
        detailRestaurant.id,
        banner.id,
        !banner.is_active
      );
      setMessage(response?.message || "Banner status updated.");
      setDetailPayload((current) => {
        if (!current?.details?.banners) return current;
        return {
          ...current,
          details: {
            ...current.details,
            banners: current.details.banners.map((entry) =>
              String(entry.id) === String(banner.id)
                ? { ...entry, ...(response?.banner || {}), is_active: !banner.is_active }
                : entry
            ),
          },
        };
      });
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(getErrorMessage(err, "Failed to update banner."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleToggleSectionStatus(section) {
    if (!detailRestaurant?.id || !section?.id) return;

    try {
      setActionLoadingId(`section:${section.id}`);
      setActionError("");
      setMessage("");
      const response = await updateAdminStoreSectionStatus(
        detailRestaurant.id,
        section.id,
        !section.is_active
      );
      setMessage(response?.message || "Section status updated.");
      setDetailPayload((current) => {
        if (!current?.details?.sections) return current;
        return {
          ...current,
          details: {
            ...current.details,
            sections: current.details.sections.map((entry) =>
              String(entry.id) === String(section.id)
                ? { ...entry, ...(response?.section || {}), is_active: !section.is_active }
                : entry
            ),
          },
        };
      });
      await loadRestaurants({ silent: true });
    } catch (err) {
      console.error(err);
      setActionError(getErrorMessage(err, "Failed to update section."));
    } finally {
      setActionLoadingId(null);
    }
  }

  const totalRestaurants = restaurants.length;
  const activeRestaurants = restaurants.filter((restaurant) => restaurant.is_active).length;
  const disabledRestaurants = totalRestaurants - activeRestaurants;

  const pendingRegistrationsCount = useMemo(
    () =>
      restaurants.filter(
        (r) => normalizeApprovalStatus(r.approval_status) === "pending"
      ).length,
    [restaurants]
  );

  const expiredSubscriptionCount = useMemo(
    () => restaurants.filter((r) => isSubscriptionExpiredState(r)).length,
    [restaurants]
  );

  const noActivePlanCount = useMemo(
    () => restaurants.filter((r) => hasNoActivePlan(r)).length,
    [restaurants]
  );

  const visibleRestaurants = useMemo(() => {
    const f = {
      approval: filterApproval,
      plan: filterPlan,
      businessMode: filterBusinessMode,
      subscriptionHealth: filterSubscriptionHealth,
    };
    return sortRestaurantsForDisplay(
      restaurants.filter((r) => matchesFilters(r, f))
    );
  }, [
    restaurants,
    filterApproval,
    filterPlan,
    filterBusinessMode,
    filterSubscriptionHealth,
  ]);

  const filterSelectClass =
    "h-9 min-w-0 rounded-full border border-slate-200/90 bg-white px-3.5 text-sm font-medium text-slate-800 shadow-sm outline-none transition sm:w-[11rem] focus:border-teal-500 focus:ring-2 focus:ring-teal-100/90";

  if (loadInitial) {
    return (
      <PageLoadingPanel title="Businesses" message="Loading businesses…" />
    );
  }

  if (!ready) {
    return (
      <PageErrorPanel
        title="Unable to load data"
        message={loadError}
        onRetry={() => loadRestaurants()}
        retryLabel="Try again"
      />
    );
  }

  return (
    <div className="osdoo-settings-container w-full space-y-4">
      <ConfirmDialog
        open={Boolean(deleteTargetRestaurant)}
        title="Delete business"
        message={
          deleteTargetRestaurant
            ? `Delete ${deleteTargetRestaurant.name}? This is only allowed when the business has no orders.`
            : ""
        }
        confirmLabel="Delete"
        danger
        busy={actionLoadingId === deleteTargetRestaurant?.id}
        onCancel={() => setDeleteTargetRestaurant(null)}
        onConfirm={async () => {
          if (!deleteTargetRestaurant) return;
          await handleDelete(deleteTargetRestaurant);
          setDeleteTargetRestaurant(null);
        }}
      />

      {modalMode ? (
        <RestaurantModal
          mode={modalMode}
          form={form}
          error={formError}
          saving={actionLoadingId === "form"}
          onChange={updateForm}
          onClose={closeModal}
          onSubmit={handleSubmit}
          platformName={platformName}
        />
      ) : null}

      {detailRestaurant ? (
        <RestaurantDetailsModal
          restaurant={detailRestaurant}
          payload={detailPayload}
          loading={detailLoading}
          error={detailError}
          busyKey={actionLoadingId}
          onClose={closeDetailsModal}
          onToggleBanner={handleToggleBannerStatus}
          onToggleSection={handleToggleSectionStatus}
        />
      ) : null}

      <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)] sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-600">
              Super Admin
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Businesses
            </h2>
            <p className="mt-1 text-sm leading-snug text-slate-500">
              Scan tenants, approve registrations, and manage plans for{" "}
              {platformName}.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="ui-btn ui-btn--primary font-bold"
          >
            Add business
          </button>
        </div>
      </div>

      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      ) : null}

      <PageRefreshErrorBanner message={loadRefreshError} />
      {actionError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {actionError}
        </div>
      ) : null}

      {adminSettings.show_admin_restaurants_verified !== false ? (
        <div className="space-y-2.5">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
              Admin alerts
            </p>
            <p className="text-[11px] text-slate-400">Click to filter the list</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryCard
              label="Pending Businesses"
              value={pendingRegistrationsCount}
              tone={pendingRegistrationsCount > 0 ? "amber" : "slate"}
              title="Show only pending registration approvals. Click again to clear."
              focusRing="focus:ring-amber-400/50"
              isActive={
                filterSubscriptionHealth === "all" && filterApproval === "pending"
              }
              onClick={() => {
                if (
                  filterSubscriptionHealth === "all" &&
                  filterApproval === "pending"
                ) {
                  setFilterApproval("all");
                } else {
                  setFilterSubscriptionHealth("all");
                  setFilterApproval("pending");
                }
              }}
            />
            <SummaryCard
              label="Expired Subscriptions"
              value={expiredSubscriptionCount}
              tone={expiredSubscriptionCount > 0 ? "rose" : "slate"}
              title="Show businesses whose subscription is expired or ended"
              focusRing="focus:ring-rose-400/45"
              isActive={filterSubscriptionHealth === "expired"}
              onClick={() => {
                if (filterSubscriptionHealth === "expired") {
                  setFilterSubscriptionHealth("all");
                } else {
                  setFilterSubscriptionHealth("expired");
                  setFilterApproval("all");
                }
              }}
            />
            <SummaryCard
              label="No Active Plan"
              value={noActivePlanCount}
              tone={noActivePlanCount > 0 ? "orange" : "slate"}
              title="Show businesses without an active or trialing subscription"
              focusRing="focus:ring-orange-400/45"
              isActive={filterSubscriptionHealth === "no_active"}
              onClick={() => {
                if (filterSubscriptionHealth === "no_active") {
                  setFilterSubscriptionHealth("all");
                } else {
                  setFilterSubscriptionHealth("no_active");
                  setFilterApproval("all");
                }
              }}
            />
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {adminSettings.show_admin_restaurants_total !== false ? (
          <SummaryCard label="Total Businesses" value={totalRestaurants} />
        ) : null}
        {adminSettings.show_admin_restaurants_active !== false ? (
          <SummaryCard
            label="Active Businesses"
            value={activeRestaurants}
            tone="emerald"
          />
        ) : null}
        {adminSettings.show_admin_restaurants_disabled !== false ? (
          <SummaryCard
            label="Disabled Businesses"
            value={disabledRestaurants}
            tone="red"
          />
        ) : null}
      </div>

      {pendingRegistrationsCount > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900/90">
              New registrations
            </p>
            <p className="mt-0.5 text-sm font-semibold text-amber-950">
              {pendingRegistrationsCount} pending
              {pendingRegistrationsCount === 1 ? "" : "s"} — sorted first
            </p>
          </div>
          {filterApproval !== "pending" ||
          filterSubscriptionHealth !== "all" ? (
            <button
              type="button"
              onClick={() => {
                setFilterSubscriptionHealth("all");
                setFilterApproval("pending");
              }}
              className="h-8 shrink-0 rounded-full border border-amber-300/80 bg-white px-4 text-xs font-semibold text-amber-950 shadow-sm transition hover:bg-amber-100/80"
            >
              Pending only
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200/70 bg-slate-100/60 px-4 py-3 shadow-sm sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="shrink-0 text-xs font-semibold text-slate-500">
              Filters
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-2.5">
              <label className="sr-only" htmlFor="admin-filter-approval">
                Approval status
              </label>
              <select
                id="admin-filter-approval"
                className={filterSelectClass}
                value={filterApproval}
                onChange={(e) => {
                  setFilterApproval(e.target.value);
                  setFilterSubscriptionHealth("all");
                }}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <label className="sr-only" htmlFor="admin-filter-plan">
                Plan
              </label>
              <select
                id="admin-filter-plan"
                className={filterSelectClass}
                value={filterPlan}
                onChange={(e) => {
                  setFilterPlan(e.target.value);
                  setFilterSubscriptionHealth("all");
                }}
              >
                <option value="all">All plans</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
              <label className="sr-only" htmlFor="admin-filter-mode">
                Business type
              </label>
              <select
                id="admin-filter-mode"
                className={filterSelectClass}
                value={filterBusinessMode}
                onChange={(e) => {
                  setFilterBusinessMode(e.target.value);
                  setFilterSubscriptionHealth("all");
                }}
              >
                <option value="all">All types</option>
                <option value="restaurant">Restaurant</option>
                <option value="grocery">Grocery</option>
                <option value="store">Store</option>
              </select>
            </div>
          </div>
          <p className="shrink-0 text-xs text-slate-500">
            {visibleRestaurants.length} / {totalRestaurants}
          </p>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Hybrid only when &quot;All types&quot; is selected.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] sm:p-3">
        {restaurants.length === 0 ? (
          <p className="text-sm font-semibold text-slate-500">
            No businesses found.
          </p>
        ) : visibleRestaurants.length === 0 ? (
          <p className="text-sm font-medium text-slate-500">
            No businesses match your filters.{" "}
            <button
              type="button"
              className="font-semibold text-teal-700 underline decoration-teal-200 underline-offset-2 hover:text-teal-900"
              onClick={() => {
                setFilterApproval("all");
                setFilterPlan("all");
                setFilterBusinessMode("all");
                setFilterSubscriptionHealth("all");
              }}
            >
              Clear filters
            </button>
          </p>
        ) : (
          <div className="space-y-1.5">
            {visibleRestaurants.map((restaurant) => {
              const isBusy = actionLoadingId === restaurant.id;
              const isPlanBusy = actionLoadingId === `plan:${restaurant.id}`;
              const isFoBusy = actionLoadingId === `fo:${restaurant.id}`;
              const subscription = restaurant.subscription || null;
              const plan = restaurant.current_plan || subscription?.plan || null;
              const subscriptionStatus =
                restaurant.subscription_status || subscription?.status || "none";
              const approvalStatus = normalizeApprovalStatus(
                restaurant.approval_status
              );
              const activePlansInCatalog = planCatalog.filter(
                (p) => p.is_active !== false
              );
              const currentPlanId = plan?.id ?? subscription?.plan_id;
              const currentPlanInActiveList =
                currentPlanId != null &&
                activePlansInCatalog.some(
                  (p) => String(p.id) === String(currentPlanId)
                );
              const assignSelectValue = currentPlanInActiveList
                ? String(currentPlanId)
                : "";

              const marketplaceBits = [
                restaurant.sponsored_active ? "Sponsored" : null,
                restaurant.featured_active ? "Featured" : null,
                Number(restaurant.listing_priority) > 0
                  ? `Priority ${restaurant.listing_priority}`
                  : null,
              ].filter(Boolean);

              const storeTypeLabel =
                normalizeBusinessMode(restaurant.business_mode) ===
                  BUSINESS_MODES.STORE && restaurant.store_type
                  ? restaurant.store_type === "other" &&
                    restaurant.store_type_custom
                    ? restaurant.store_type_custom
                    : STORE_TYPE_OPTIONS.find(
                        (o) => o.value === restaurant.store_type
                      )?.label || restaurant.store_type
                  : null;

              const ownerPhone =
                restaurant.owner_phone != null && String(restaurant.owner_phone).trim() !== ""
                  ? String(restaurant.owner_phone).trim()
                  : null;

              return (
                <div
                  key={restaurant.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-sm transition hover:shadow-md sm:p-3"
                >
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.05fr)_minmax(16rem,1fr)] md:items-start md:gap-4">
                    <div className="min-w-0 border-b border-slate-100 pb-2 md:border-b-0 md:pb-0">
                      <div className="flex w-full min-w-0 items-center gap-2">
                        <h3
                          className="min-w-0 truncate text-base font-extrabold leading-tight text-slate-900"
                          title={restaurant.name}
                        >
                          {restaurant.name}
                        </h3>
                        {restaurant.is_verified ? <VerifiedBadge /> : null}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <StatusBadge active={restaurant.is_active} />
                        <ApprovalStatusBadge
                          status={restaurant.approval_status}
                        />
                        <PlanBadge
                          subscription={{
                            ...subscription,
                            plan,
                            status: subscriptionStatus,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-slate-600">
                        {getBusinessModeLabel(restaurant.business_mode)}
                        {storeTypeLabel ? ` · ${storeTypeLabel}` : ""}
                      </p>
                      {marketplaceBits.length > 0 ? (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {marketplaceBits.join(" · ")}
                        </p>
                      ) : null}
                    </div>

                    <div className="min-w-0 space-y-0.5 border-b border-slate-100 pb-2 text-sm md:border-b-0 md:border-l md:border-slate-100 md:pl-4 md:pb-0">
                      <p className="font-bold text-slate-900">
                        {restaurant.owner_name && restaurant.owner_name !== "Unassigned"
                          ? restaurant.owner_name
                          : "Unassigned"}
                      </p>
                      <p className="break-all text-xs text-slate-600">
                        {restaurant.owner_email || "—"}
                      </p>
                      <p className="text-xs text-slate-600">
                        {ownerPhone || "—"}
                      </p>
                      <p className="pt-1 text-[10px] text-slate-400">
                        {formatDate(restaurant.created_at)}
                        {subscription?.end_date ? (
                          <span> · sub {formatDate(subscription.end_date)}</span>
                        ) : null}
                        {restaurant.plan ? (
                          <span> · legacy: {restaurant.plan}</span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex min-w-0 flex-col gap-1.5 md:border-l md:border-slate-100 md:pl-4">
                      <p className="text-xs font-medium tabular-nums text-slate-800">
                        <span className="text-slate-500">Orders</span>{" "}
                        {restaurant.orders_count ?? 0}
                        <span className="mx-1.5 text-slate-300">|</span>
                        <span className="text-slate-500">Users</span>{" "}
                        {restaurant.users_count ?? 0}
                        <span className="mx-1.5 text-slate-300">|</span>
                        <span className="text-slate-500">Revenue</span>{" "}
                    {formatMoney(
                      restaurant.revenue,
                      resolveCurrencyCode(restaurant.currency)
                    )}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {approvalStatus !== "approved" ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleApproval(restaurant.id, "approved")
                            }
                            disabled={isBusy}
                            className="ui-btn ui-btn--primary ui-btn--sm"
                          >
                            {isBusy ? "…" : "Approve"}
                          </button>
                        ) : null}
                        {approvalStatus !== "rejected" ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleApproval(restaurant.id, "rejected")
                            }
                            disabled={isBusy}
                            className="ui-btn ui-btn--danger ui-btn--sm"
                          >
                            {isBusy ? "…" : "Reject"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleToggle(restaurant.id)}
                          disabled={isBusy}
                          className={
                            restaurant.is_active
                              ? "ui-btn ui-btn--danger ui-btn--sm"
                              : "ui-btn ui-btn--success ui-btn--sm"
                          }
                        >
                          {isBusy
                            ? "…"
                            : restaurant.is_active
                              ? "Disable"
                              : "Enable"}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-end gap-2">
                        <label
                          className="sr-only"
                          htmlFor={`assign-plan-${restaurant.id}`}
                        >
                          Change plan
                        </label>
                        <select
                          id={`assign-plan-${restaurant.id}`}
                          className="h-8 min-w-0 max-w-full flex-1 rounded-lg border border-slate-200/90 bg-slate-50/90 px-2 text-xs font-medium text-slate-800 shadow-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100/80 disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-xs"
                          disabled={isPlanBusy}
                          value={assignSelectValue}
                          title="Creates a new active subscription; previous active terms are cancelled. Legacy plan field is not used."
                          onChange={(e) => {
                            const v = e.target.value;
                            if (!v) return;
                            handleAssignPlan(restaurant, Number(v));
                          }}
                        >
                          <option value="">
                            {currentPlanId != null && !currentPlanInActiveList
                              ? "Plan inactive — choose…"
                              : "Change plan…"}
                          </option>
                          {activePlansInCatalog.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                                  {p.name} —{" "}
                                  {formatMoney(
                                    p.price,
                                    resolveCurrencyCode(p.currency)
                                  )}{" "}
                                  / {p.duration_days}d
                            </option>
                          ))}
                        </select>
                        {isPlanBusy ? (
                          <span className="text-[10px] text-slate-500" aria-hidden>
                            …
                          </span>
                        ) : null}
                      </div>
                      {activePlansInCatalog.length === 0 ? (
                        <p className="text-[10px] text-amber-800">
                          Add a plan under Admin → Plans.
                        </p>
                      ) : null}

                      <div className="mt-1.5 rounded-lg border border-slate-100/90 bg-slate-50/60 px-2 py-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Feature overrides
                        </p>
                        <p className="text-[9px] leading-3 text-slate-400">
                          Per business — overrides the assigned plan for these
                          product flags. Clear to use the plan only.
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {BUSINESS_FEATURE_OVERRIDES.map(({ key, label }) => {
                            const on = hasFeature(restaurant, key);
                            const o = restaurant.feature_overrides;
                            const hasKey =
                              o &&
                              typeof o === "object" &&
                              !Array.isArray(o) &&
                              Object.prototype.hasOwnProperty.call(o, key);
                            return (
                              <button
                                key={key}
                                type="button"
                                title={`${label}: ${on ? "on" : "off"}${
                                  hasKey ? " (override set)" : " (from plan or default)"
                                } — click to toggle override`}
                                disabled={isBusy || isFoBusy}
                                onClick={() =>
                                  handleFeatureOverrideClick(restaurant, key)
                                }
                                className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition ${
                                  isBusy || isFoBusy
                                    ? "cursor-not-allowed opacity-50"
                                    : "hover:opacity-90"
                                } ${
                                  on
                                    ? "border-emerald-200/90 bg-emerald-50/90 text-emerald-800"
                                    : "border-slate-200/90 bg-white text-slate-500"
                                } ${
                                  hasKey
                                    ? "ring-1 ring-amber-200/80"
                                    : "ring-0"
                                }`}
                              >
                                {label}: {on ? "On" : "Off"}
                              </button>
                            );
                          })}
                        </div>
                        {restaurant.feature_overrides &&
                        typeof restaurant.feature_overrides === "object" &&
                        !Array.isArray(restaurant.feature_overrides) &&
                        Object.keys(restaurant.feature_overrides).length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleClearFeatureOverrides(restaurant)
                            }
                            disabled={isBusy || isFoBusy}
                            className="mt-1 text-[9px] font-bold text-amber-800 underline-offset-2 hover:underline"
                          >
                            Clear all overrides
                          </button>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 border-t border-dashed border-slate-100/90 pt-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(restaurant)}
                          disabled={isBusy}
                          className="ui-btn ui-btn--secondary ui-btn--sm"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(restaurant)}
                          disabled={isBusy}
                          className="ui-btn ui-btn--secondary ui-btn--sm"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetRestaurant(restaurant)}
                          disabled={isBusy}
                          className="ui-btn ui-btn--danger ui-btn--sm"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(restaurant.id)}
                          disabled={isBusy}
                          className={
                            restaurant.is_verified
                              ? "ui-btn ui-btn--secondary ui-btn--sm"
                              : "ui-btn ui-btn--primary ui-btn--sm"
                          }
                        >
                          {isBusy
                            ? "…"
                            : restaurant.is_verified
                              ? "Unverify"
                              : "Verify"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
