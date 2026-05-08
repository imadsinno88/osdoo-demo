import { useEffect, useMemo, useState } from "react";
import AccordionSection from "../../components/AccordionSection";
import ImageUploadField from "../../components/ImageUploadField";
import { getSettings, updateSettings } from "../../services/settingsService";
import { getPublicPlatformSettings } from "../../services/platformSettingsService";
import { getPlatformDeliveryPricingMode } from "../../utils/haversineKm";
import {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
} from "../../services/paymentMethodService";
import {
  connectStripeAccount,
  getStripeConnectStatus,
  getStripeOnboardingLink,
} from "../../services/stripeConnectService";
import { MENU_TEMPLATES } from "../../constants/menuTemplates";
import { getStoredRestaurant, patchStoredSession } from "../../utils/authStorage";
import { useDeliveryGeolocation } from "../../hooks/useDeliveryGeolocation";
import {
  BUSINESS_MODES,
  BUSINESS_MODE_OPTIONS,
  STORE_TYPE_OPTIONS,
  normalizeBusinessMode,
} from "../../utils/businessMode";
import { PageLoadingPanel } from "../../components/PageLoadState";
import { SettingsSectionGroup } from "../../components/ui/SettingsSectionGroup";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import {
  listBusinessBackups,
  createBusinessBackup,
  restoreBusinessBackup,
  restoreBusinessBackupUpload,
  downloadBusinessBackup,
  deleteBusinessBackup,
  updateBusinessSystem,
} from "../../services/businessSystemService";
import {
  exportBusinessData,
  importBusinessData,
} from "../../services/businessDataService";

/**
 * Shared payment flow copy — owner-facing; clarifies which save applies where.
 */
const SETTINGS_PAYMENT_UX = {
  paymentsGroupDescription:
    "Checkout toggles and Stripe (below) are saved with Save settings on this page. Custom pay-to methods have their own Create/Update. For MontyPay credentials and the gateway form, use Settings → Payments in the sidebar, then Open Payment setup.",
  paymentsSectionDescription:
    "What customers can select at checkout. These switches are part of the main settings form and use the sticky Save bar like the rest of this page.",
  advancedPaymentsDescription:
    "Optional named methods with instructions. Creating or updating saves that row immediately and does not use the sticky bar.",
  paymentMethodEditorSubcopy:
    "Saves on its own when you tap Create or Update. The sticky bar only saves the main settings form (including the checkout toggles and Stripe in this section above).",
};

const DATA_ENTITY_OPTIONS = [
  { key: "items", label: "Items" },
  { key: "categories", label: "Categories" },
  { key: "customers", label: "Customers" },
  { key: "settings", label: "Settings" },
];

function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function summarizeRestore(summary) {
  if (!summary || typeof summary !== "object") {
    return "";
  }
  const parts = [
    `categories ${Number(summary.categories || 0)}`,
    `items ${Number(summary.items || 0)}`,
    `orders ${Number(summary.orders || 0)}`,
    `customers ${Number(summary.customers || 0)}`,
  ];
  return parts.join(" • ");
}

/**
 * User-visible copy only (labels, hints, help text) — no API field names or save logic.
 */
function getSettingsPageUiCopy(businessMode) {
  const m = normalizeBusinessMode(businessMode);

  if (m === BUSINESS_MODES.STORE) {
    return {
      ...SETTINGS_PAYMENT_UX,
      configEyebrow: "Store config",
      intro:
        "Store profile, checkout, and payouts — product catalog and inventory live under Items and Categories.",
      nameField: "Store name",
      businessTypeHelp:
        "Choose what you sell. This sets your public storefront, catalog, and which tools apply. You can change it anytime.",
      appearanceGroupDescription:
        "Images, colors, and business description for your public storefront and listings.",
      logoLabel: "Store logo",
      logoHelper:
        "Used as your store logo in listings, checkout, and public pages where available.",
      coverLabel: "Store cover image",
      coverHelper:
        "Shown on your public storefront, listing, and other hero surfaces for shoppers.",
      menuSectionTitle: "",
      menuSectionDescription: "",
      menuTemplateLabel: "",
      menuPrimaryColorLabel: "",
      menuAccentColorLabel: "",
      menuStyleLabel: "",
      phInstagram: "https://instagram.com/yourstore",
      phFacebook: "https://facebook.com/yourstore",
      phTiktok: "https://tiktok.com/@yourstore",
      phWebsite: "https://example.com",
      socialLinksCardDescription:
        "Social profiles, website, and optional map coordinates for your storefront and delivery.",
      scheduleDescription:
        "Set open/close times and use a daily schedule to control availability when needed.",
      tableOrderHint: "",
      deliveryHeaderDescription:
        "Business rules, flat delivery fee, and distance-based pricing for checkout. Turn delivery on or off in Operations (Enable delivery).",
      driverAutoHint:
        "The first available active driver on your business account is linked automatically when a delivery order is created.",
      cardReadyHint:
        "Use this when you are ready for online gateway-based card payments at checkout.",
      stripeSectionDescription:
        "Connect a Stripe Express account so card payments are paid out to you with 0% platform order commission on eligible charges.",
      stripeH3Unconnected: "Connect Stripe to receive card payments",
      stripeBodyConnected:
        "Your business can receive eligible card payments directly through Stripe.",
      stripeBodyCompleteOnboarding:
        "Complete onboarding before card payments can be routed to your Stripe account.",
      stripeBodySetup:
        "Set up Stripe Express to receive order payments for your business directly. The platform does not take order commission.",
      accountNamePlaceholder: "Business or account name",
    };
  }

  if (m === BUSINESS_MODES.GROCERY) {
    return {
      ...SETTINGS_PAYMENT_UX,
      configEyebrow: "Grocery config",
      intro:
        "Grocery storefront, delivery, and payment options — no table service or menu QR flows in this mode.",
      nameField: "Business name",
      businessTypeHelp:
        "Choose what you sell. This sets your public catalog, storefront, and which tools apply. You can change it anytime.",
      appearanceGroupDescription:
        "Branding, images, and colors for your grocery catalog storefront.",
      logoLabel: "Storefront logo",
      logoHelper:
        "Used as your storefront logo in the marketplace and checkout where available.",
      coverLabel: "Storefront cover image",
      coverHelper:
        "Shown on your public catalog, listing, and key shopper-facing surfaces.",
      menuSectionTitle: "",
      menuSectionDescription: "",
      menuTemplateLabel: "",
      menuPrimaryColorLabel: "",
      menuAccentColorLabel: "",
      menuStyleLabel: "",
      phInstagram: "https://instagram.com/yourstore",
      phFacebook: "https://facebook.com/yourstore",
      phTiktok: "https://tiktok.com/@yourstore",
      phWebsite: "https://example.com",
      socialLinksCardDescription:
        "Social profiles, website, and optional map coordinates for your catalog storefront and delivery.",
      scheduleDescription:
        "Control open/close hours and use a daily schedule for availability when needed.",
      tableOrderHint: "",
      deliveryHeaderDescription:
        "Business rules, flat delivery fee, and distance-based pricing for checkout. Turn delivery on or off in Operations (Enable delivery).",
      driverAutoHint:
        "The first available active driver for your business is linked automatically when a delivery order is created.",
      cardReadyHint:
        "Use this when you are ready for online gateway-based card payments at checkout.",
      stripeSectionDescription:
        "Connect a Stripe Express account so card payments are paid out to you with 0% platform order commission on eligible charges.",
      stripeH3Unconnected: "Connect Stripe to receive card payments",
      stripeBodyConnected:
        "Your business can receive eligible card payments directly through Stripe.",
      stripeBodyCompleteOnboarding:
        "Complete onboarding before card payments can be routed to your Stripe account.",
      stripeBodySetup:
        "Set up Stripe Express to receive order payments for your business directly. The platform does not take order commission.",
      accountNamePlaceholder: "Business or account name",
    };
  }

  if (m === BUSINESS_MODES.HYBRID) {
    return {
      ...SETTINGS_PAYMENT_UX,
      configEyebrow: "Business config",
      intro:
        "Business profile, storefront, delivery, and payment options in one place.",
      nameField: "Business name",
      businessTypeHelp:
        "Choose your sales model. This sets your public presence and which tools apply. You can change it anytime.",
      appearanceGroupDescription:
        "Branding, colors, social links, and optional menu list styling for your public presence.",
      logoLabel: "Brand logo",
      logoHelper:
        "Used as your brand logo in listings, checkout, and public pages where available.",
      coverLabel: "Cover image",
      coverHelper:
        "Shown on your public presence and listing hero across channels.",
      menuSectionTitle: "Menu & list style",
      menuSectionDescription:
        "Controls the restaurant menu shown at /menu/:slug. Your marketplace storefront at /shop/:slug uses marketplace categories, banners, sections, promotions, and store settings instead.",
      menuTemplateLabel: "Menu template (/menu)",
      menuPrimaryColorLabel: "Primary menu color",
      menuAccentColorLabel: "Accent color",
      menuStyleLabel: "Menu display style",
      phInstagram: "https://instagram.com/yourbrand",
      phFacebook: "https://facebook.com/yourbrand",
      phTiktok: "https://tiktok.com/@yourbrand",
      phWebsite: "https://example.com",
      socialLinksCardDescription:
        "Social profiles, website, and map pin for delivery — shared across your public channels.",
      scheduleDescription:
        "Control open/close hours and whether your business uses a daily schedule for availability.",
      tableOrderHint:
        "Allow QR or table-based ordering for dine-in where you offer it.",
      deliveryHeaderDescription:
        "Business rules, flat delivery fee, and distance-based pricing for checkout. Turn delivery on or off in Operations (Enable delivery).",
      driverAutoHint:
        "The first available active driver on this business is linked automatically when a delivery order is created.",
      cardReadyHint:
        "Use this when you are ready for online gateway-based card payments at checkout.",
      stripeSectionDescription:
        "Connect a Stripe Express account so card payments are paid out to you with 0% platform order commission on eligible charges.",
      stripeH3Unconnected: "Connect Stripe to receive card payments",
      stripeBodyConnected:
        "Your business can receive eligible card payments directly through Stripe.",
      stripeBodyCompleteOnboarding:
        "Complete onboarding before card payments can be routed to your Stripe account.",
      stripeBodySetup:
        "Set up Stripe Express to receive order payments for your business directly. The platform does not take order commission.",
      accountNamePlaceholder: "Business or account name",
    };
  }

  return {
    ...SETTINGS_PAYMENT_UX,
    configEyebrow: "Restaurant config",
    intro:
      "Operations, delivery, brand, and payment methods in one place.",
    nameField: "Restaurant name",
    businessTypeHelp:
      "Choose what you sell. This sets your public storefront (menu or shop) and which tools apply. You can change it anytime.",
    appearanceGroupDescription:
      "Branding, colors, social links, and optional public menu styling.",
    logoLabel: "Restaurant logo",
    logoHelper: "Used as your restaurant logo where available.",
    coverLabel: "Restaurant cover image",
    coverHelper: "Shown as the public menu hero cover image.",
    menuSectionTitle: "Public menu style",
    menuSectionDescription:
      "Template, menu theme colors, and light/dark display (restaurant and hybrid only).",
    menuTemplateLabel: "Menu template",
    menuPrimaryColorLabel: "Menu primary color",
    menuAccentColorLabel: "Menu accent color",
    menuStyleLabel: "Menu style",
    phInstagram: "https://instagram.com/restaurant",
    phFacebook: "https://facebook.com/restaurant",
    phTiktok: "https://tiktok.com/@restaurant",
    phWebsite: "https://restaurant.com",
    socialLinksCardDescription:
      "Social profiles, website, and map coordinates for delivery and discovery.",
    scheduleDescription:
      "Control open/close hours and whether the restaurant uses a schedule for availability.",
    tableOrderHint:
      "Allow QR or table-based ordering for dine-in.",
    deliveryHeaderDescription:
      "Business rules, flat delivery fee, and distance-based pricing for checkout. Turn delivery on or off in Order control (Enable delivery).",
    driverAutoHint:
      "The first available active driver (same restaurant) is linked automatically when a delivery order is created.",
    cardReadyHint:
      "Use this when the restaurant is ready for online gateway-based card payments.",
    stripeSectionDescription:
      "Connect a Stripe Express account so card payments go directly to your restaurant with 0% platform commission.",
    stripeH3Unconnected: "Connect Stripe to receive card payments",
    stripeBodyConnected:
      "Your restaurant can receive eligible card payments directly through Stripe.",
    stripeBodyCompleteOnboarding:
      "Complete onboarding before card payments can be routed to your Stripe account.",
    stripeBodySetup:
      "Set up Stripe Express to receive restaurant order payments directly. The platform does not take order commission.",
    accountNamePlaceholder: "Restaurant name",
  };
}

function SectionCard({ title, description, children, when = true }) {
  if (!when) {
    return null;
  }
  return (
    <AccordionSection title={title} description={description} defaultOpen>
      {children}
    </AccordionSection>
  );
}

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-sm font-bold text-slate-800">
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * Read-only summary of the marketplace flags the Super Admin controls
 * for this restaurant. Owners cannot toggle these from their own
 * dashboard — this card simply mirrors the current state returned by
 * `/me` so they know whether their listing is Verified, Featured, or
 * Sponsored. If the backend hasn't yet run the marketplace migration
 * the entire card hides itself.
 */
function MarketplaceStatusCard() {
  const restaurant = getStoredRestaurant() || {};

  const hasAnyField =
    "is_verified" in restaurant ||
    "is_featured" in restaurant ||
    "is_sponsored" in restaurant ||
    "featured_until" in restaurant ||
    "sponsored_until" in restaurant;

  if (!hasAnyField) {
    return null;
  }

  const verified = Boolean(restaurant.is_verified);

  // Mirror the backend active-state logic so the owner sees the same
  // truth the public marketplace uses.
  const now = Date.now();
  const featuredUntil = restaurant.featured_until
    ? new Date(restaurant.featured_until).getTime()
    : null;
  const sponsoredUntil = restaurant.sponsored_until
    ? new Date(restaurant.sponsored_until).getTime()
    : null;
  const featuredActive =
    Boolean(restaurant.is_featured) &&
    (!featuredUntil || featuredUntil > now);
  const sponsoredActive =
    Boolean(restaurant.is_sponsored) &&
    (!sponsoredUntil || sponsoredUntil > now);

  const items = [
    {
      label: "Verified",
      active: verified,
      tone: "teal",
      hint: "Shows a verified badge on your public listing.",
    },
    {
      label: "Featured",
      active: featuredActive,
      tone: "indigo",
      hint: featuredActive && restaurant.featured_until
        ? `Active until ${new Date(restaurant.featured_until).toLocaleDateString()}`
        : "Promoted in the Featured places section.",
    },
    {
      label: "Sponsored",
      active: sponsoredActive,
      tone: "amber",
      hint: sponsoredActive && restaurant.sponsored_until
        ? `Active until ${new Date(restaurant.sponsored_until).toLocaleDateString()}`
        : "Promoted in the top marketplace banner.",
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-[var(--color-primary)]">
            Marketplace Status
          </p>
          <h4 className="mt-1 text-base font-black text-slate-900">
            Managed by the platform
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            These flags are controlled by the platform admin and drive
            your visibility on the public marketplace. Reach out to
            support to request Featured or Sponsored placements.
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {items.map((item) => {
          const activeTone =
            item.tone === "amber"
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : item.tone === "indigo"
                ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                : "border-red-200 bg-red-50 text-red-800";
          const inactiveTone =
            "border-slate-200 bg-white text-slate-500";

          return (
            <div
              key={item.label}
              className={`rounded-2xl border px-4 py-3 ${
                item.active ? activeTone : inactiveTone
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black uppercase tracking-wide">
                  {item.label}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                    item.active
                      ? "bg-white/70"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.active ? "Active" : "Off"}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium opacity-80">{item.hint}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange, hint = "" }) {
  return (
    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-1"
      />
      <span>
        <span className="block text-sm font-bold text-slate-900">{label}</span>
        {hint ? (
          <span className="mt-1 block text-xs text-slate-500">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}

function PaymentMethodTypeLabel({ type }) {
  const labels = {
    cod: "Cash on Delivery",
    whish_money: "Whish Money",
    card: "Card / Gateway",
    manual: "Manual / Traditional",
  };

  return (
    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
      {labels[type] || type}
    </span>
  );
}

const emptyPaymentForm = {
  name: "",
  type: "manual",
  is_active: true,
  phone: "",
  account_name: "",
  account_number: "",
  instructions: "",
  payment_link: "",
  sort_order: 0,
};

function getErrorMessage(err, fallback) {
  const errors = err?.response?.data?.errors;

  if (errors && typeof errors === "object") {
    const first = Object.values(errors).flat().filter(Boolean)[0];
    if (first) return String(first);
  }

  return err?.response?.data?.message || err?.message || fallback;
}

/** Snapshot compare for main settings form (key order–independent). */
function stableStringifySettings(obj) {
  if (obj === null || obj === undefined) {
    return JSON.stringify(obj);
  }
  if (typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map((item) => stableStringifySettings(item)).join(",")}]`;
  }
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map(
      (k) =>
        `${JSON.stringify(k)}:${stableStringifySettings(obj[k])}`
    )
    .join(",")}}`;
}

function cloneSettingsState(s) {
  try {
    return structuredClone(s);
  } catch {
    return JSON.parse(JSON.stringify(s));
  }
}

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    address: "",

    brand_name: "",
    description: "",
    primary_color: "#0ea5e9",
    secondary_color: "#0f172a",
    logo_url: "",
    cover_image: "",
    menu_template: "modern",
    menu_primary_color: "#0ea5e9",
    menu_accent_color: "#F97316",
    menu_style: "light",
    instagram: "",
    facebook: "",
    tiktok: "",
    website: "",
    google_maps_link: "",
    store_lat: "",
    store_lng: "",
    enable_map_picker: false,
    google_maps_api_key: "",

    accepts_orders: true,
    enable_table_order: true,
    enable_pickup: true,
    enable_delivery: true,
    delivery_assign_mode: "manual",
    driver_earning_mode: "fixed",
    driver_fixed_earning: 0,
    driver_earning_percentage: 0,

    opening_time: "08:00",
    closing_time: "23:00",
    use_schedule: true,

    min_order: 0,
    delivery_fee: 0,
    delivery_price_per_km: 1,
    minimum_delivery_fee: 0,
    max_delivery_distance_km: "",
    delivery_time: 30,
    enable_vat: false,
    vat_percentage: 0,
    vat_label: "VAT",
    vat_included_in_prices: false,

    cash: true,
    whish_money: true,
    monty_pay: false,
    card_ready: false,

    business_mode: BUSINESS_MODES.RESTAURANT,
    store_type: "",
    store_type_custom: "",
    delivery_zones: [],
  });

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [editingPaymentId, setEditingPaymentId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [deleteTargetPaymentMethodId, setDeleteTargetPaymentMethodId] = useState(null);
  const [stripeStatus, setStripeStatus] = useState({
    connected: false,
    stripe_account_id: "",
    charges_enabled: false,
    details_submitted: false,
  });
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeMessage, setStripeMessage] = useState("");
  const [stripeError, setStripeError] = useState("");
  const [platformDeliveryMode, setPlatformDeliveryMode] = useState("both");
  const [businessBackups, setBusinessBackups] = useState([]);
  const [businessSystemBusy, setBusinessSystemBusy] = useState(false);
  const [businessSystemMessage, setBusinessSystemMessage] = useState("");
  const [businessSystemError, setBusinessSystemError] = useState("");
  const [dataExportFormat, setDataExportFormat] = useState("json");
  const [dataImportType, setDataImportType] = useState("items");
  const [dataImportMode, setDataImportMode] = useState("append");
  const [dataImportFile, setDataImportFile] = useState(null);
  const [dataImportResult, setDataImportResult] = useState(null);
  const [backupRestoreUploadFile, setBackupRestoreUploadFile] = useState(null);
  const [systemConfirmAction, setSystemConfirmAction] = useState(null);
  /** Last successfully loaded or saved main settings payload (for dirty detection). */
  const [savedSettingsSnapshot, setSavedSettingsSnapshot] = useState(null);

  const {
    status: storeGeoStatus,
    message: storeGeoMessage,
    request: requestStoreGeo,
  } = useDeliveryGeolocation();

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe_connect") === "return") {
      setStripeMessage("Stripe onboarding returned. Refreshing payment status...");
      window.history.replaceState({}, "", window.location.pathname);
    }
    if (params.get("stripe_connect") === "refresh") {
      setStripeError("Stripe onboarding expired. Start setup again to continue.");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  async function load() {
    try {
      setLoading(true);
      setError("");
      setPaymentError("");

      const [settingsData, methodsData, backupsData] = await Promise.all([
        getSettings(),
        getPaymentMethods(),
        listBusinessBackups().catch(() => []),
      ]);

      const nextSettings = {
        name: settingsData.name || "",
        email: settingsData.email || "",
        phone: settingsData.phone || "",
        whatsapp: settingsData.whatsapp || "",
        address: settingsData.address || "",

        brand_name: settingsData.brand_name || "",
        description: settingsData.description || "",
        primary_color: settingsData.primary_color || "#0ea5e9",
        secondary_color: settingsData.secondary_color || "#0f172a",
        logo_url: settingsData.logo_url || "",
        cover_image: settingsData.cover_image || "",
        menu_template: settingsData.menu_template || "modern",
        menu_primary_color: settingsData.menu_primary_color || "#0ea5e9",
        menu_accent_color: settingsData.menu_accent_color || "#F97316",
        menu_style: settingsData.menu_style || "light",
        instagram: settingsData.instagram || "",
        facebook: settingsData.facebook || "",
        tiktok: settingsData.tiktok || "",
        website: settingsData.website || "",
        google_maps_link: settingsData.google_maps_link || "",
        store_lat:
          settingsData.store_lat != null && settingsData.store_lat !== ""
            ? String(settingsData.store_lat)
            : "",
        store_lng:
          settingsData.store_lng != null && settingsData.store_lng !== ""
            ? String(settingsData.store_lng)
            : "",
        enable_map_picker: Boolean(settingsData.enable_map_picker),
        google_maps_api_key: settingsData.google_maps_api_key || "",

        accepts_orders: Boolean(settingsData.accepts_orders),
        enable_table_order: Boolean(settingsData.enable_table_order),
        enable_pickup: Boolean(settingsData.enable_pickup),
        enable_delivery: Boolean(settingsData.enable_delivery),
        delivery_assign_mode:
          Boolean(settingsData.auto_assign_delivery_orders) &&
          !Boolean(settingsData.manual_assign_delivery_orders)
            ? "auto"
            : "manual",
        driver_earning_mode:
          String(settingsData.driver_earning_mode || "fixed") ===
          "percentage"
            ? "percentage"
            : "fixed",
        driver_fixed_earning: Number(settingsData.driver_fixed_earning ?? 0),
        driver_earning_percentage: Number(
          settingsData.driver_earning_percentage ?? 0
        ),

        opening_time: settingsData.opening_time || "08:00",
        closing_time: settingsData.closing_time || "23:00",
        use_schedule: Boolean(settingsData.use_schedule),

        min_order: Number(settingsData.min_order ?? 0),
        delivery_fee: Number(settingsData.delivery_fee ?? 0),
        delivery_price_per_km: Number(
          settingsData.delivery_price_per_km != null
            ? settingsData.delivery_price_per_km
            : 1
        ),
        minimum_delivery_fee: Number(settingsData.minimum_delivery_fee ?? 0),
        max_delivery_distance_km:
          settingsData.max_delivery_distance_km != null &&
          settingsData.max_delivery_distance_km !== ""
            ? String(settingsData.max_delivery_distance_km)
            : "",
        delivery_time: Number(settingsData.delivery_time ?? 30),
        enable_vat: Boolean(settingsData.enable_vat),
        vat_percentage: Number(settingsData.vat_percentage ?? 0),
        vat_label: settingsData.vat_label || "VAT",
        vat_included_in_prices: Boolean(settingsData.vat_included_in_prices),

        cash: Boolean(settingsData.cash),
        whish_money: Boolean(settingsData.whish_money),
        monty_pay: false,
        card_ready: Boolean(settingsData.card_ready),

        business_mode: normalizeBusinessMode(settingsData.business_mode),
        store_type: settingsData.store_type
          ? String(settingsData.store_type)
          : "",
        store_type_custom: settingsData.store_type_custom
          ? String(settingsData.store_type_custom)
          : "",
        delivery_zones: Array.isArray(settingsData.delivery_zones)
          ? settingsData.delivery_zones.map((z) => ({
              label: z?.label != null ? String(z.label) : "Zone",
              center_lat: z?.center_lat != null ? String(z.center_lat) : "",
              center_lng: z?.center_lng != null ? String(z.center_lng) : "",
              radius_km: z?.radius_km != null ? String(z.radius_km) : "",
            }))
          : [],
      };

      setSettings(nextSettings);
      setSavedSettingsSnapshot(cloneSettingsState(nextSettings));

      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
      setBusinessBackups(Array.isArray(backupsData) ? backupsData : []);
      try {
        const publicPlatform = await getPublicPlatformSettings({ force: true });
        setPlatformDeliveryMode(
          getPlatformDeliveryPricingMode(publicPlatform)
        );
      } catch {
        setPlatformDeliveryMode("both");
      }
      await loadStripeStatus();
    } catch (err) {
      console.error(err);
      setError("Failed to load settings");
      setPaymentError("Failed to load payment methods");
    } finally {
      setLoading(false);
    }
  }

  async function loadStripeStatus({ silent = true } = {}) {
    try {
      const status = await getStripeConnectStatus();
      setStripeStatus(status);
      return status;
    } catch (err) {
      console.warn("Failed to load Stripe Connect status:", err);
      if (!silent) {
        throw err;
      }

      return null;
    }
  }

  async function refreshBusinessBackups() {
    try {
      const rows = await listBusinessBackups();
      setBusinessBackups(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Failed to load business backups:", err);
    }
  }

  async function handleCreateBusinessBackup() {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      const response = await createBusinessBackup({
        include_images: true,
        include_restaurant_folder: false,
      });
      await refreshBusinessBackups();
      const backupName = response?.backup?.filename || "Backup";
      setBusinessSystemMessage(`${backupName} created successfully.`);
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to create business backup."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleDownloadBusinessBackup(backupId) {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      await downloadBusinessBackup(backupId);
      setBusinessSystemMessage("Backup download started.");
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to download backup."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleDeleteBusinessBackup(backupId) {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      await deleteBusinessBackup(backupId);
      await refreshBusinessBackups();
      setBusinessSystemMessage("Backup deleted successfully.");
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to delete backup."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleRestoreBusinessBackup(backupId, confirmationText) {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      const response = await restoreBusinessBackup(backupId, {
        confirm: true,
        confirmation_text: confirmationText,
      });
      await refreshBusinessBackups();
      const summary = summarizeRestore(response?.summary);
      setBusinessSystemMessage(
        summary
          ? `Business backup restored successfully (${summary}).`
          : "Business backup restored successfully."
      );
      await load();
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to restore business backup."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleRestoreBusinessBackupUpload(confirmationText) {
    if (!backupRestoreUploadFile) {
      setBusinessSystemError("Choose a backup zip file to restore.");
      return;
    }

    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      const response = await restoreBusinessBackupUpload(backupRestoreUploadFile, {
        confirm: true,
        confirmation_text: confirmationText,
      });
      setBackupRestoreUploadFile(null);
      const summary = summarizeRestore(response?.summary);
      setBusinessSystemMessage(
        summary
          ? `Uploaded backup restored successfully (${summary}).`
          : "Uploaded backup restored successfully."
      );
      await refreshBusinessBackups();
      await load();
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to restore uploaded backup."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleBusinessSystemUpdate(payload, successMessage, confirmationText) {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      await updateBusinessSystem({
        ...payload,
        confirm: true,
        confirmation_text: confirmationText,
      });
      setBusinessSystemMessage(successMessage);
      await load();
    } catch (err) {
      console.error(err);
      setBusinessSystemError(getErrorMessage(err, "Failed to apply system update action."));
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  function openSystemConfirm(action) {
    setSystemConfirmAction(action);
  }

  async function handleExportBusinessData(type) {
    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      setDataImportResult(null);
      await exportBusinessData(type, dataExportFormat);
      setBusinessSystemMessage(
        `${String(type).toUpperCase()} export downloaded successfully (${dataExportFormat.toUpperCase()}).`
      );
    } catch (err) {
      console.error(err);
      setBusinessSystemError(
        getErrorMessage(err, `Failed to export ${type}.`)
      );
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  async function handleImportBusinessData(event) {
    event.preventDefault();
    if (!dataImportFile) {
      setBusinessSystemError("Choose a file to import first.");
      return;
    }

    try {
      setBusinessSystemBusy(true);
      setBusinessSystemMessage("");
      setBusinessSystemError("");
      const response = await importBusinessData(
        dataImportType,
        dataImportFile,
        dataImportMode
      );
      setDataImportResult(response?.summary || null);
      setBusinessSystemMessage(
        `${String(dataImportType).toUpperCase()} import completed.`
      );
      setDataImportFile(null);
      await load();
    } catch (err) {
      console.error(err);
      setDataImportResult(null);
      setBusinessSystemError(
        getErrorMessage(err, `Failed to import ${dataImportType}.`)
      );
    } finally {
      setBusinessSystemBusy(false);
    }
  }

  function updateField(key, value) {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function addDeliveryZone() {
    setSettings((prev) => ({
      ...prev,
      delivery_zones: [
        ...(Array.isArray(prev.delivery_zones) ? prev.delivery_zones : []),
        {
          label: `Zone ${
            (Array.isArray(prev.delivery_zones) ? prev.delivery_zones.length : 0) + 1
          }`,
          center_lat: "",
          center_lng: "",
          radius_km: "3",
        },
      ],
    }));
  }

  function updateDeliveryZone(index, key, value) {
    setSettings((prev) => {
      const list = Array.isArray(prev.delivery_zones)
        ? [...prev.delivery_zones]
        : [];
      if (!list[index]) return prev;
      list[index] = { ...list[index], [key]: value };
      return { ...prev, delivery_zones: list };
    });
  }

  function removeDeliveryZone(index) {
    setSettings((prev) => {
      const list = Array.isArray(prev.delivery_zones)
        ? prev.delivery_zones.filter((_, i) => i !== index)
        : [];
      return { ...prev, delivery_zones: list };
    });
  }

  function updatePaymentForm(key, value) {
    setPaymentForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function resetPaymentForm() {
    setPaymentForm(emptyPaymentForm);
    setEditingPaymentId(null);
    setPaymentSuccess("");
    setPaymentError("");
  }

  function startEditPayment(method) {
    setEditingPaymentId(method.id);
    setPaymentForm({
      name: method.name || "",
      type: method.type || "manual",
      is_active: Boolean(method.is_active),
      phone: method.phone || "",
      account_name: method.account_name || "",
      account_number: method.account_number || "",
      instructions: method.instructions || "",
      payment_link: method.payment_link || "",
      sort_order: Number(method.sort_order ?? 0),
    });
    setPaymentSuccess("");
    setPaymentError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setSuccess("");
      setError("");

      const mode = normalizeBusinessMode(settings.business_mode);
      if (mode === BUSINESS_MODES.STORE && settings.store_type === "other") {
        const custom = String(settings.store_type_custom || "").trim();
        if (!custom) {
          setError("Please specify your store type when you select “Other”.");
          setSaving(false);
          return;
        }
      }

      const payload = {
        ...settings,
        menu_template: settings.menu_template || "modern",
        monty_pay: false,
        business_mode: mode,
        store_type: mode === BUSINESS_MODES.STORE ? settings.store_type || null : null,
        store_type_custom:
          mode === BUSINESS_MODES.STORE && settings.store_type === "other"
            ? String(settings.store_type_custom || "").trim() || null
            : null,
      };

      const savedSettings = await updateSettings(payload);

      if (savedSettings?.restaurant) {
        patchStoredSession({ restaurant: savedSettings.restaurant });
      }

      setSuccess("Saved successfully");
      setSavedSettingsSnapshot(cloneSettingsState(settings));
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  }

  function handleDiscardSettings() {
    if (!savedSettingsSnapshot) {
      return;
    }
    setSettings(cloneSettingsState(savedSettingsSnapshot));
    setError("");
    setSuccess("");
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();

    try {
      setPaymentSaving(true);
      setPaymentSuccess("");
      setPaymentError("");

      if (editingPaymentId) {
        await updatePaymentMethod(editingPaymentId, paymentForm);
        setPaymentSuccess("Payment method updated successfully.");
      } else {
        await createPaymentMethod(paymentForm);
        setPaymentSuccess("Payment method created successfully.");
      }

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
      resetPaymentForm();
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to save payment method.");
    } finally {
      setPaymentSaving(false);
    }
  }

  async function handleStripeConnect() {
    try {
      setStripeLoading(true);
      setStripeMessage("");
      setStripeError("");
      await connectStripeAccount();
      const url = await getStripeOnboardingLink();

      if (!url) {
        setStripeError("Stripe onboarding link was not returned.");
        await loadStripeStatus();
        return;
      }

      window.location.href = url;
    } catch (err) {
      console.error("Failed to start Stripe Connect:", err);
      setStripeError(getErrorMessage(err, "Failed to start Stripe setup."));
    } finally {
      setStripeLoading(false);
    }
  }

  async function handleCompleteStripeSetup() {
    try {
      setStripeLoading(true);
      setStripeMessage("");
      setStripeError("");
      const url = await getStripeOnboardingLink();

      if (!url) {
        setStripeError("Stripe onboarding link was not returned.");
        await loadStripeStatus();
        return;
      }

      window.location.href = url;
    } catch (err) {
      console.error("Failed to continue Stripe onboarding:", err);
      setStripeError(getErrorMessage(err, "Failed to continue Stripe setup."));
    } finally {
      setStripeLoading(false);
    }
  }

  async function handleRefreshStripeStatus() {
    try {
      setStripeLoading(true);
      setStripeMessage("");
      setStripeError("");

      const status = await loadStripeStatus({ silent: false });

      if (!status?.connected) {
        setStripeMessage("Stripe is not connected yet. Start setup to enable card payouts.");
        return;
      }

      if (status.charges_enabled && status.details_submitted) {
        setStripeMessage("Stripe status refreshed. Card payouts are enabled.");
        return;
      }

      setStripeMessage("Stripe status refreshed. Complete onboarding to enable card payouts.");
    } catch (err) {
      console.error("Failed to refresh Stripe Connect status:", err);
      setStripeError(getErrorMessage(err, "Failed to refresh Stripe status."));
    } finally {
      setStripeLoading(false);
    }
  }

  async function handleDeletePayment(id) {
    try {
      setPaymentError("");
      setPaymentSuccess("");

      await deletePaymentMethod(id);

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);

      if (editingPaymentId === id) {
        resetPaymentForm();
      }

      setPaymentSuccess("Payment method deleted successfully.");
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to delete payment method.");
    }
  }

  async function handleToggleActive(method) {
    try {
      setPaymentError("");
      setPaymentSuccess("");

      await updatePaymentMethod(method.id, {
        ...method,
        is_active: !method.is_active,
      });

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to update payment method status.");
    }
  }

  const settingsFormDirty = useMemo(() => {
    if (!savedSettingsSnapshot) {
      return false;
    }
    return (
      stableStringifySettings(settings) !==
      stableStringifySettings(savedSettingsSnapshot)
    );
  }, [settings, savedSettingsSnapshot]);

  useEffect(() => {
    if (settingsFormDirty) {
      setSuccess("");
    }
  }, [settingsFormDirty]);

  if (loading) {
    return <PageLoadingPanel title="Settings" message="Loading settings…" />;
  }

  const businessMode = normalizeBusinessMode(settings.business_mode);
  const ui = getSettingsPageUiCopy(businessMode);
  const showMenuTemplate =
    businessMode === BUSINESS_MODES.RESTAURANT ||
    businessMode === BUSINESS_MODES.HYBRID;
  const showTableOrderToggle =
    businessMode === BUSINESS_MODES.RESTAURANT ||
    businessMode === BUSINESS_MODES.HYBRID;

  const ownerDeliveryPricingLocked = platformDeliveryMode === "platform_only";
  const flatDeliveryFallbackFee = Number(settings.delivery_fee ?? 0);
  const distanceRatePerKm = Number(settings.delivery_price_per_km ?? 0);
  const showZeroFallbackWarning =
    !ownerDeliveryPricingLocked &&
    Number.isFinite(flatDeliveryFallbackFee) &&
    flatDeliveryFallbackFee === 0;
  const businessNameForConfirm = String(settings.name || "").trim();

  return (
    <div
      className={`w-full space-y-4 px-0${settingsFormDirty ? " pb-28 sm:pb-32" : ""}`}
    >
      <ConfirmDialog
        open={deleteTargetPaymentMethodId !== null}
        title="Delete payment method"
        message="Delete this payment method?"
        confirmLabel="Delete"
        danger
        busy={paymentSaving}
        onCancel={() => setDeleteTargetPaymentMethodId(null)}
        onConfirm={async () => {
          if (deleteTargetPaymentMethodId == null) return;
          await handleDeletePayment(deleteTargetPaymentMethodId);
          setDeleteTargetPaymentMethodId(null);
        }}
      />
      <ConfirmDialog
        open={systemConfirmAction !== null}
        title={systemConfirmAction?.title || "Confirm action"}
        message={systemConfirmAction?.message || ""}
        warning={systemConfirmAction?.warning || ""}
        confirmLabel={systemConfirmAction?.confirmLabel || "Confirm"}
        danger
        busy={businessSystemBusy}
        requireText
        requiredValue={systemConfirmAction?.requiredValue || "RESET"}
        requiredLabel={
          systemConfirmAction?.requiredLabel ||
          `Type "${systemConfirmAction?.requiredValue || "RESET"}" to continue`
        }
        requiredPlaceholder={systemConfirmAction?.requiredValue || "RESET"}
        onCancel={() => setSystemConfirmAction(null)}
        onConfirm={async (typedValue) => {
          if (!systemConfirmAction) {
            return;
          }
          const action = systemConfirmAction;
          setSystemConfirmAction(null);
          if (action.type === "restore_backup") {
            await handleRestoreBusinessBackup(action.backupId, typedValue);
            return;
          }
          if (action.type === "restore_upload") {
            await handleRestoreBusinessBackupUpload(typedValue);
            return;
          }
          if (action.type === "delete_backup") {
            await handleDeleteBusinessBackup(action.backupId);
            return;
          }
          if (action.type === "reset_settings") {
            await handleBusinessSystemUpdate(
              { reset_settings: true },
              "Business settings reset applied.",
              typedValue
            );
            return;
          }
          if (action.type === "apply_default_theme") {
            await handleBusinessSystemUpdate(
              { apply_default_theme: true },
              "Default theme applied.",
              typedValue
            );
            return;
          }
          if (action.type === "reset_menu") {
            await handleBusinessSystemUpdate(
              { reset_menu: true },
              "Menu reset applied.",
              typedValue
            );
          }
        }}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[var(--osdoo-shadow-sm)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-primary)]">
          {ui.configEyebrow}
        </p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1.5 text-sm leading-snug text-slate-500">
          {ui.intro}
        </p>
      </div>

      {success && !settingsFormDirty ? (
        <div
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          role="status"
        >
          {success}
        </div>
      ) : null}
      {error && !settingsFormDirty ? (
        <div
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <form
        id="osdoo-main-settings-form"
        onSubmit={handleSubmit}
        className="space-y-0"
      >
        <SettingsSectionGroup
          label="General"
          description="Profile, business type, and marketplace visibility."
        >
        <SectionCard
          title="Branding"
          description="Main contact and identity details shown across your system."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label={ui.nameField}>
              <input
                value={settings.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="Email">
              <input
                value={settings.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="Phone">
              <input
                value={settings.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="WhatsApp">
              <input
                value={settings.whatsapp}
                onChange={(e) => updateField("whatsapp", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Address">
                <input
                  value={settings.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                />
              </Field>
            </div>

            <div className="md:col-span-2">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Business type
                </label>
                <p className="mb-3 text-xs leading-relaxed text-slate-500">
                  {ui.businessTypeHelp}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {BUSINESS_MODE_OPTIONS.map((opt) => {
                    const selected = settings.business_mode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setSettings((prev) => ({
                            ...prev,
                            business_mode: opt.value,
                            ...(opt.value !== BUSINESS_MODES.STORE
                              ? { store_type: "", store_type_custom: "" }
                              : {}),
                          }));
                        }}
                        className={`rounded-2xl border-2 p-4 text-left transition ${
                          selected
                            ? "border-red-500 bg-red-50/90 ring-2 ring-red-100"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-black text-slate-900">
                            {opt.label}
                          </span>
                          {selected ? (
                            <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                              Selected
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {settings.business_mode === BUSINESS_MODES.STORE ? (
                  <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                    <Field label="Store type">
                      <select
                        value={settings.store_type || ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSettings((prev) => ({
                            ...prev,
                            store_type: v,
                            store_type_custom:
                              v === "other" ? prev.store_type_custom : "",
                          }));
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug text-sm font-semibold text-slate-900"
                      >
                        <option value="">Select a category</option>
                        {STORE_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {settings.store_type === "other" ? (
                      <Field label="Specify store type">
                        <input
                          value={settings.store_type_custom}
                          onChange={(e) =>
                            updateField("store_type_custom", e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug text-sm text-slate-900"
                          placeholder="e.g. bookstore, pet supplies"
                          autoComplete="off"
                        />
                      </Field>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="md:col-span-2">
              <MarketplaceStatusCard />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Data Management & System"
          description="Business-scoped data export/import, backup, restore, and safe reset actions. These tools apply only to this business."
        >
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">Export Data</h4>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Format
                  </label>
                  <select
                    value={dataExportFormat}
                    onChange={(e) => setDataExportFormat(e.target.value === "csv" ? "csv" : "json")}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                    disabled={businessSystemBusy}
                  >
                    <option value="json">JSON</option>
                    <option value="csv">CSV</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {DATA_ENTITY_OPTIONS.map((entity) => (
                  <button
                    key={`export-${entity.key}`}
                    type="button"
                    onClick={() => handleExportBusinessData(entity.key)}
                    disabled={businessSystemBusy}
                    className="ui-btn ui-btn--secondary"
                  >
                    Export {entity.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4"
            >
              <h4 className="text-sm font-black text-slate-900">Import Data</h4>
              <p className="mt-1 text-xs text-slate-500">
                Upload JSON or CSV, choose target and mode, then run import.
                Invalid rows are returned as errors without crashing the whole import.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Data Type
                  </label>
                  <select
                    value={dataImportType}
                    onChange={(e) => setDataImportType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    disabled={businessSystemBusy}
                  >
                    {DATA_ENTITY_OPTIONS.map((entity) => (
                      <option key={`import-${entity.key}`} value={entity.key}>
                        {entity.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mode
                  </label>
                  <select
                    value={dataImportMode}
                    onChange={(e) =>
                      setDataImportMode(
                        e.target.value === "replace" ? "replace" : "append"
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    disabled={businessSystemBusy}
                  >
                    <option value="append">Append</option>
                    <option value="replace">Replace</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    File
                  </label>
                  <input
                    type="file"
                    accept=".json,.csv,.txt"
                    onChange={(e) => setDataImportFile(e.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    disabled={businessSystemBusy}
                  />
                </div>
              </div>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={handleImportBusinessData}
                  disabled={businessSystemBusy}
                  className="ui-btn ui-btn--primary"
                >
                  {businessSystemBusy ? "Importing..." : "Run Import"}
                </button>
              </div>
              {dataImportResult ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Import Summary
                  </p>
                  <div className="mt-2 grid gap-2 text-sm text-slate-700 sm:grid-cols-5">
                    <p>Total: {Number(dataImportResult.total_rows || 0)}</p>
                    <p>Created: {Number(dataImportResult.created || 0)}</p>
                    <p>Updated: {Number(dataImportResult.updated || 0)}</p>
                    <p>Skipped: {Number(dataImportResult.skipped || 0)}</p>
                    <p>Failed: {Number(dataImportResult.failed || 0)}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">Backup</h4>
                <button
                  type="button"
                  onClick={refreshBusinessBackups}
                  disabled={businessSystemBusy}
                  className="text-xs font-bold text-slate-600 underline-offset-2 hover:underline"
                >
                  Refresh
                </button>
              </div>
              <p className="mb-3 text-xs text-slate-500">
                Create a business-scoped backup archive for this business only.
              </p>
              <button
                type="button"
                onClick={handleCreateBusinessBackup}
                disabled={businessSystemBusy}
                className="ui-btn ui-btn--primary"
              >
                {businessSystemBusy ? "Working..." : "Create Backup"}
              </button>
              {businessBackups.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No backups yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {businessBackups.map((backup) => (
                    <div
                      key={backup.id}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {backup.filename || backup.id}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {backup.created_at
                            ? new Date(backup.created_at).toLocaleString()
                            : "Unknown date"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Size: {formatBytes(backup.size_bytes)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadBusinessBackup(backup.id)}
                          disabled={businessSystemBusy}
                          className="ui-btn ui-btn--secondary"
                        >
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openSystemConfirm({
                              type: "restore_backup",
                              backupId: backup.id,
                              title: "Restore backup",
                              message:
                                "This will replace this business data with the selected backup.",
                              warning:
                                "Only this business will be restored. This action cannot be undone.",
                              confirmLabel: "Restore",
                              requiredValue: businessNameForConfirm || "RESET",
                              requiredLabel: businessNameForConfirm
                                ? `Type "${businessNameForConfirm}" to restore`
                                : 'Type "RESET" to restore',
                            })
                          }
                          disabled={businessSystemBusy}
                          className="ui-btn ui-btn--secondary"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openSystemConfirm({
                              type: "delete_backup",
                              backupId: backup.id,
                              title: "Delete backup file",
                              message:
                                "Delete this backup file from server storage?",
                              warning:
                                "This deletes the archive permanently for this business.",
                              confirmLabel: "Delete",
                              requiredValue: "RESET",
                              requiredLabel: 'Type "RESET" to delete this backup',
                            })
                          }
                          disabled={businessSystemBusy}
                          className="ui-btn ui-btn--danger"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <h4 className="text-sm font-black text-slate-900">Restore</h4>
              <p className="mt-1 text-xs text-slate-500">
                Upload a previous business backup archive and restore only this
                business.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Backup zip file
                  </label>
                  <input
                    type="file"
                    accept=".zip"
                    onChange={(e) =>
                      setBackupRestoreUploadFile(e.target.files?.[0] || null)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    disabled={businessSystemBusy}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openSystemConfirm({
                      type: "restore_upload",
                      title: "Restore uploaded backup",
                      message:
                        "This will replace this business data with the uploaded backup file.",
                      warning:
                        "Only this business will be restored. Platform/global data is not affected.",
                      confirmLabel: "Restore Upload",
                      requiredValue: businessNameForConfirm || "RESET",
                      requiredLabel: businessNameForConfirm
                        ? `Type "${businessNameForConfirm}" to restore`
                        : 'Type "RESET" to restore',
                    })
                  }
                  disabled={businessSystemBusy || !backupRestoreUploadFile}
                  className="ui-btn ui-btn--secondary"
                >
                  Restore from Upload
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <h4 className="text-sm font-black text-slate-900">Reset Tools</h4>
              <p className="mt-1 text-xs text-slate-500">
                Destructive actions for this business only.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openSystemConfirm({
                      type: "reset_settings",
                      title: "Reset business settings",
                      message: "Reset settings for this business only.",
                      warning:
                        "This resets owner business settings only (not global platform settings).",
                      confirmLabel: "Reset Settings",
                      requiredValue: "RESET",
                      requiredLabel: 'Type "RESET" to reset settings',
                    })
                  }
                  disabled={businessSystemBusy}
                  className="ui-btn ui-btn--secondary"
                >
                  Reset settings
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openSystemConfirm({
                      type: "apply_default_theme",
                      title: "Apply default theme",
                      message: "Apply default menu/theme colors for this business.",
                      warning:
                        "This will replace current theme selections for this business.",
                      confirmLabel: "Apply Theme",
                      requiredValue: "RESET",
                      requiredLabel: 'Type "RESET" to apply default theme',
                    })
                  }
                  disabled={businessSystemBusy}
                  className="ui-btn ui-btn--secondary"
                >
                  Apply default theme
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openSystemConfirm({
                      type: "reset_menu",
                      title: "Reset menu",
                      message: "Delete current menu/catalog data for this business.",
                      warning:
                        "This may delete items, categories, modifiers, and their relations for this business only.",
                      confirmLabel: "Reset Menu",
                      requiredValue: "RESET",
                      requiredLabel: 'Type "RESET" to reset menu',
                    })
                  }
                  disabled={businessSystemBusy}
                  className="ui-btn ui-btn--danger"
                >
                  Reset menu
                </button>
              </div>
            </div>

            {businessSystemError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {businessSystemError}
              </div>
            ) : null}

            {businessSystemMessage ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                {businessSystemMessage}
              </div>
            ) : null}
          </div>
        </SectionCard>
        </SettingsSectionGroup>

        <SettingsSectionGroup
          label="Appearance & storefront"
          description={ui.appearanceGroupDescription}
        >
        <SectionCard
          title="Appearance"
          description="Brand data and visual identity used by your public presence."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Brand Name">
              <input
                value={settings.brand_name}
                onChange={(e) => updateField("brand_name", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <div className="md:col-span-2">
              <ImageUploadField
                label={ui.logoLabel}
                value={settings.logo_url}
                folder="restaurants/logos"
                onChange={(url) => updateField("logo_url", url)}
                helper={ui.logoHelper}
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label={ui.coverLabel}
                value={settings.cover_image}
                folder="restaurants/covers"
                onChange={(url) => updateField("cover_image", url)}
                helper={ui.coverHelper}
              />
            </div>

            <Field label="Primary Color">
              <input
                value={settings.primary_color}
                onChange={(e) => updateField("primary_color", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="Secondary Color">
              <input
                value={settings.secondary_color}
                onChange={(e) => updateField("secondary_color", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Description">
                <textarea
                  value={settings.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                />
              </Field>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          when={showMenuTemplate}
          title={ui.menuSectionTitle}
          description={ui.menuSectionDescription}
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label={ui.menuTemplateLabel}>
              <select
                value={settings.menu_template}
                onChange={(e) => updateField("menu_template", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              >
                {MENU_TEMPLATES.map((template) => (
                  <option key={template.value} value={template.value}>
                    {template.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={ui.menuPrimaryColorLabel}>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_primary_color || "#0ea5e9"}
                  onChange={(e) =>
                    updateField("menu_primary_color", e.target.value)
                  }
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  value={settings.menu_primary_color}
                  onChange={(e) =>
                    updateField("menu_primary_color", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                />
              </div>
            </Field>

            <Field label={ui.menuAccentColorLabel}>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_accent_color || "#F97316"}
                  onChange={(e) =>
                    updateField("menu_accent_color", e.target.value)
                  }
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  value={settings.menu_accent_color}
                  onChange={(e) =>
                    updateField("menu_accent_color", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                />
              </div>
            </Field>

            <Field label={ui.menuStyleLabel}>
              <select
                value={settings.menu_style}
                onChange={(e) => updateField("menu_style", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title="Social links & store location"
          description={ui.socialLinksCardDescription}
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Instagram">
              <input
                value={settings.instagram}
                onChange={(e) => updateField("instagram", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                placeholder={ui.phInstagram}
              />
            </Field>

            <Field label="Facebook">
              <input
                value={settings.facebook}
                onChange={(e) => updateField("facebook", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                placeholder={ui.phFacebook}
              />
            </Field>

            <Field label="TikTok">
              <input
                value={settings.tiktok}
                onChange={(e) => updateField("tiktok", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                placeholder={ui.phTiktok}
              />
            </Field>

            <Field label="Website">
              <input
                value={settings.website}
                onChange={(e) => updateField("website", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                placeholder={ui.phWebsite}
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Google Maps Link">
                <input
                  value={settings.google_maps_link}
                  onChange={(e) =>
                    updateField("google_maps_link", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
                  placeholder="https://maps.google.com/..."
                />
              </Field>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-sm font-bold text-slate-800">Store location</p>
              <p className="mt-1 text-xs text-slate-500">
                Optional latitude and longitude of your store. When set, these
                are used first for delivery distance and delivery fee
                calculations (more reliable than only a Maps link). Save after
                changing values.
              </p>
              <p className="mt-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Current: </span>
                <span className="font-mono tabular-nums">
                  {(settings.store_lat || "").toString().trim() || "—"}
                </span>
                <span className="text-slate-400">, </span>
                <span className="font-mono tabular-nums">
                  {(settings.store_lng || "").toString().trim() || "—"}
                </span>
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Latitude">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={settings.store_lat}
                    onChange={(e) => updateField("store_lat", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="e.g. 33.8938"
                    autoComplete="off"
                  />
                </Field>
                <Field label="Longitude">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={settings.store_lng}
                    onChange={(e) => updateField("store_lng", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="e.g. 35.5018"
                    autoComplete="off"
                  />
                </Field>
              </div>
              <button
                type="button"
                disabled={saving || storeGeoStatus === "loading"}
                onClick={async () => {
                  const r = await requestStoreGeo();
                  if (r) {
                    updateField("store_lat", String(r.lat));
                    updateField("store_lng", String(r.lng));
                  }
                }}
                className="mt-3 inline-flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-red-200 hover:bg-red-50/50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {storeGeoStatus === "loading"
                  ? "Getting location…"
                  : "Use current location (fill fields)"}
              </button>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Uses this device&apos;s browser location at your business when
                you are on site — review numbers, then save.
              </p>
              {storeGeoStatus === "success" && storeGeoMessage ? (
                <p
                  className="mt-2 text-xs font-semibold text-emerald-700"
                  role="status"
                >
                  {storeGeoMessage} — continue with Save to apply.
                </p>
              ) : null}
              {storeGeoStatus === "error" && storeGeoMessage ? (
                <p
                  className="mt-2 text-xs font-semibold text-rose-600"
                  role="alert"
                >
                  {storeGeoMessage}
                </p>
              ) : null}
            </div>

            <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-sm font-bold text-slate-800">
                Maps &amp; Delivery Location
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Used for customer delivery address picker. Restrict this browser key by domain in Google Cloud.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <Toggle
                  label="Enable map picker"
                  hint="When enabled with a valid key, customers can pin delivery location on a real map."
                  checked={settings.enable_map_picker}
                  onChange={(e) => updateField("enable_map_picker", e.target.checked)}
                />
                <Field label="Google Maps browser API key">
                  <input
                    value={settings.google_maps_api_key || ""}
                    onChange={(e) => updateField("google_maps_api_key", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="AIza..."
                    autoComplete="off"
                  />
                </Field>
              </div>
              {settings.enable_map_picker &&
              !String(settings.google_maps_api_key || "").trim() ? (
                <p className="mt-2 text-xs font-semibold text-amber-700">
                  Map picker is enabled but no Google Maps API key is set.
                </p>
              ) : null}
            </div>
          </div>
        </SectionCard>
        </SettingsSectionGroup>

        <SettingsSectionGroup
          label="Operations"
          description="Order channels and opening hours."
        >
        <SectionCard
          title="Order Control"
          description="Control how customers can place orders on your business."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Toggle
              label="Accept Orders"
              hint="Completely enable or disable incoming orders."
              checked={settings.accepts_orders}
              onChange={(e) => updateField("accepts_orders", e.target.checked)}
            />

            <Toggle
              label="Enable Delivery"
              hint="Allow customers to place delivery orders."
              checked={settings.enable_delivery}
              onChange={(e) => updateField("enable_delivery", e.target.checked)}
            />

            <Toggle
              label="Enable Pickup"
              hint="Allow customers to place pickup orders."
              checked={settings.enable_pickup}
              onChange={(e) => updateField("enable_pickup", e.target.checked)}
            />

            {showTableOrderToggle ? (
              <Toggle
                label="Enable Table Order"
                hint={ui.tableOrderHint}
                checked={settings.enable_table_order}
                onChange={(e) =>
                  updateField("enable_table_order", e.target.checked)
                }
              />
            ) : null}
          </div>
        </SectionCard>

        <SectionCard
          title="Schedule"
          description={ui.scheduleDescription}
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="md:col-span-3">
              <Toggle
                label="Use Schedule"
                hint="Use opening and closing times to control availability."
                checked={settings.use_schedule}
                onChange={(e) => updateField("use_schedule", e.target.checked)}
              />
            </div>

            <Field label="Opening Time">
              <input
                type="time"
                value={settings.opening_time}
                onChange={(e) => updateField("opening_time", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="Closing Time">
              <input
                type="time"
                value={settings.closing_time}
                onChange={(e) => updateField("closing_time", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>
          </div>
        </SectionCard>
        </SettingsSectionGroup>

        <SettingsSectionGroup
          label="Delivery"
          description="Fees, driver assignment, and optional delivery zones."
        >
        <SectionCard
          title="Delivery"
          description={ui.deliveryHeaderDescription}
        >
          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Driver assignment
            </p>
            <p className="mt-1 text-sm leading-snug text-slate-600">
              Choose how delivery orders are linked to your driver accounts. Manual
              mode lets you pick a driver on each order. Auto mode assigns an
              available driver when a new delivery order is placed (see Drivers page
              to create accounts and mark availability).
            </p>
            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input
                  type="radio"
                  name="delivery_assign_mode"
                  checked={settings.delivery_assign_mode === "manual"}
                  onChange={() =>
                    setSettings((p) => ({ ...p, delivery_assign_mode: "manual" }))
                  }
                  className="mt-1"
                />
                <span>
                  <span className="text-sm font-bold text-slate-900">
                    Manual assign
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    You choose the driver on the Orders page.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input
                  type="radio"
                  name="delivery_assign_mode"
                  checked={settings.delivery_assign_mode === "auto"}
                  onChange={() =>
                    setSettings((p) => ({ ...p, delivery_assign_mode: "auto" }))
                  }
                  className="mt-1"
                />
                <span>
                  <span className="text-sm font-bold text-slate-900">
                    Auto assign
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {ui.driverAutoHint}
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Driver earnings (per delivery)
            </p>
            <p className="mt-1 text-sm leading-snug text-slate-600">
              Amount is saved on each order when a driver is assigned. Changing
              these rules does not change past orders.
            </p>
            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input
                  type="radio"
                  name="driver_earning_mode"
                  checked={settings.driver_earning_mode === "fixed"}
                  onChange={() =>
                    setSettings((p) => ({ ...p, driver_earning_mode: "fixed" }))
                  }
                  className="mt-1"
                />
                <span className="text-sm font-bold text-slate-900">
                  Fixed amount per order
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input
                  type="radio"
                  name="driver_earning_mode"
                  checked={settings.driver_earning_mode === "percentage"}
                  onChange={() =>
                    setSettings((p) => ({
                      ...p,
                      driver_earning_mode: "percentage",
                    }))
                  }
                  className="mt-1"
                />
                <span className="text-sm font-bold text-slate-900">
                  Percent of delivery fee
                </span>
              </label>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {settings.driver_earning_mode === "fixed" ? (
                <Field label="Fixed earning (per order)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={settings.driver_fixed_earning}
                    onChange={(e) =>
                      updateField("driver_fixed_earning", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </Field>
              ) : (
                <Field label="Percentage of delivery fee (%)">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={settings.driver_earning_percentage}
                    onChange={(e) =>
                      updateField("driver_earning_percentage", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </Field>
              )}
            </div>
          </div>

          {ownerDeliveryPricingLocked ? (
            <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm font-semibold text-amber-900">
              The platform is managing delivery prices for this marketplace.
              Your saved values stay on file, but checkout uses the platform
              settings until the mode is changed.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label="Minimum Order">
              <input
                type="number"
                value={settings.min_order}
                onChange={(e) => updateField("min_order", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            <Field label="Flat delivery fee (fallback)">
              <input
                type="number"
                value={settings.delivery_fee}
                onChange={(e) => updateField("delivery_fee", e.target.value)}
                disabled={ownerDeliveryPricingLocked || saving}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug disabled:cursor-not-allowed disabled:opacity-60"
              />
            </Field>

            <Field label="Delivery Time (minutes)">
              <input
                type="number"
                value={settings.delivery_time}
                onChange={(e) => updateField("delivery_time", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug"
              />
            </Field>
          </div>

          {showZeroFallbackWarning ? (
            <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-semibold leading-relaxed text-amber-900">
              Fallback delivery fee is 0. Customers without location will see
              free delivery.
            </p>
          ) : null}

          {showZeroFallbackWarning && distanceRatePerKm > 0 ? (
            <p className="mt-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold leading-relaxed text-amber-900">
              Distance pricing only works when the customer shares location.
            </p>
          ) : null}

          <p
            className={`mt-4 text-xs leading-relaxed text-slate-500 ${
              ownerDeliveryPricingLocked ? "opacity-50" : ""
            }`}
          >
            When checkout can measure distance (saved address with coordinates,
            or customer shares location) it uses the values below. Otherwise the
            flat delivery fee still applies. Empty max distance means no
            soft warning in checkout.
          </p>

          <div
            className={`mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 ${
              ownerDeliveryPricingLocked ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <Field label="Price per km">
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.delivery_price_per_km}
                onChange={(e) => updateField("delivery_price_per_km", e.target.value)}
                disabled={ownerDeliveryPricingLocked || saving}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug disabled:cursor-not-allowed"
              />
            </Field>

            <Field label="Minimum delivery fee (distance)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.minimum_delivery_fee}
                onChange={(e) => updateField("minimum_delivery_fee", e.target.value)}
                disabled={ownerDeliveryPricingLocked || saving}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug disabled:cursor-not-allowed"
              />
            </Field>

            <Field label="Max distance (km, soft warning)">
              <input
                type="number"
                min="0"
                step="0.1"
                value={settings.max_delivery_distance_km}
                onChange={(e) => updateField("max_delivery_distance_km", e.target.value)}
                disabled={ownerDeliveryPricingLocked || saving}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug disabled:cursor-not-allowed"
                placeholder="Optional"
              />
            </Field>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <p className="text-sm font-bold text-slate-800">Taxes / VAT</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              VAT is calculated by the backend when the order is placed.
            </p>
            <div className="mt-3 space-y-2">
              <Toggle
                label="Enable VAT"
                checked={settings.enable_vat}
                onChange={(e) => updateField("enable_vat", e.target.checked)}
              />
              <Toggle
                label="VAT included in prices"
                hint="If enabled, VAT is shown for transparency but not added again on top of total."
                checked={settings.vat_included_in_prices}
                onChange={(e) =>
                  updateField("vat_included_in_prices", e.target.checked)
                }
              />
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <Field label="VAT label">
                <input
                  type="text"
                  value={settings.vat_label}
                  onChange={(e) => updateField("vat_label", e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                  placeholder="VAT"
                />
              </Field>
              <Field label="VAT percentage">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.vat_percentage}
                  onChange={(e) => updateField("vat_percentage", e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                />
              </Field>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="text-sm font-bold text-slate-800">Delivery zones</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Optional. Add circular service areas (center + radius in km). If
              you list one or more valid zones, only customers who share a
              location inside a zone can check out for delivery. Leave empty to
              rely only on distance and max range, as before.
            </p>
            <button
              type="button"
              onClick={addDeliveryZone}
              disabled={saving}
              className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm transition hover:border-red-200 hover:bg-red-50/50 disabled:opacity-50"
            >
              Add zone
            </button>
            <ul className="mt-4 space-y-3">
              {(Array.isArray(settings.delivery_zones) ? settings.delivery_zones : []).map(
                (zone, index) => (
                  <li
                    key={index}
                    className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">
                        Zone {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDeliveryZone(index)}
                        disabled={saving}
                        className="text-xs font-bold text-rose-600 hover:underline disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Label">
                        <input
                          value={zone.label}
                          onChange={(e) =>
                            updateDeliveryZone(index, "label", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5"
                          disabled={saving}
                        />
                      </Field>
                      <Field label="Radius (km)">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={zone.radius_km}
                          onChange={(e) =>
                            updateDeliveryZone(index, "radius_km", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5"
                          disabled={saving}
                        />
                      </Field>
                      <Field label="Center latitude">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={zone.center_lat}
                          onChange={(e) =>
                            updateDeliveryZone(index, "center_lat", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5"
                          disabled={saving}
                        />
                      </Field>
                      <Field label="Center longitude">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={zone.center_lng}
                          onChange={(e) =>
                            updateDeliveryZone(index, "center_lng", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5"
                          disabled={saving}
                        />
                      </Field>
                    </div>
                  </li>
                )
              )}
            </ul>
          </div>
        </SectionCard>
        </SettingsSectionGroup>

        <SettingsSectionGroup
          label="Payments & payouts"
          description={ui.paymentsGroupDescription}
        >
        <SectionCard
          title="Payments"
          description={ui.paymentsSectionDescription}
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Toggle
              label="Cash on Delivery (COD)"
              hint="Accept cash payment on delivery or pickup."
              checked={settings.cash}
              onChange={(e) => updateField("cash", e.target.checked)}
            />

            <Toggle
              label="Whish Money"
              hint="Enable Whish Money as a payment option."
              checked={settings.whish_money}
              onChange={(e) => updateField("whish_money", e.target.checked)}
            />

            <Toggle
              label="Card / Gateway"
              hint={ui.cardReadyHint}
              checked={settings.card_ready}
              onChange={(e) => updateField("card_ready", e.target.checked)}
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Receive Payments (Stripe)"
          description={ui.stripeSectionDescription}
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Stripe Connect
                </p>
                <h3 className="mt-1.5 text-lg font-black text-slate-900">
                  {stripeStatus.connected
                    ? "Stripe account connected"
                    : ui.stripeH3Unconnected}
                </h3>
                <p className="mt-1.5 text-sm leading-snug text-slate-500">
                  {stripeStatus.charges_enabled
                    ? ui.stripeBodyConnected
                    : stripeStatus.connected
                      ? ui.stripeBodyCompleteOnboarding
                      : ui.stripeBodySetup}
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                {!stripeStatus.connected ? (
                  <button
                    type="button"
                    onClick={handleStripeConnect}
                    disabled={stripeLoading}
                    className="ui-btn ui-btn--primary font-bold"
                  >
                    {stripeLoading ? (
                      <>
                        <span
                          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                          aria-hidden
                        />
                        Opening Stripe…
                      </>
                    ) : (
                      "Connect Stripe"
                    )}
                  </button>
                ) : !stripeStatus.charges_enabled || !stripeStatus.details_submitted ? (
                  <button
                    type="button"
                    onClick={handleCompleteStripeSetup}
                    disabled={stripeLoading}
                    className="ui-btn ui-btn--primary font-bold"
                  >
                    {stripeLoading ? (
                      <>
                        <span
                          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                          aria-hidden
                        />
                        Opening Stripe…
                      </>
                    ) : (
                      "Complete setup"
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-black text-emerald-700">
                    Connected
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleRefreshStripeStatus}
                  disabled={stripeLoading}
                  className="ui-btn ui-btn--secondary"
                >
                  {stripeLoading ? (
                    <>
                      <span
                        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent"
                        aria-hidden
                      />
                      Refreshing…
                    </>
                  ) : (
                    "Refresh status"
                  )}
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Account
                </p>
                <p className="mt-0.5 truncate text-sm font-black text-slate-900">
                  {stripeStatus.stripe_account_id || "--"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Charges
                </p>
                <p className="mt-0.5 text-sm font-black text-slate-900">
                  {stripeStatus.charges_enabled ? "Enabled" : "Not enabled"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Details
                </p>
                <p className="mt-0.5 text-sm font-black text-slate-900">
                  {stripeStatus.details_submitted ? "Submitted" : "Incomplete"}
                </p>
              </div>
            </div>

            {stripeMessage ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {stripeMessage}
              </div>
            ) : null}

            {stripeError ? (
              <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {stripeError}
              </div>
            ) : null}
          </div>
        </SectionCard>
        </SettingsSectionGroup>
      </form>

        <SettingsSectionGroup
          label="Custom payment methods"
          description={ui.advancedPaymentsDescription}
        >
        <SectionCard
          title="Add or manage methods"
          description="Names, instructions, and account details shown to customers when they pick a manual payment type."
        >
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4">
              {paymentMethods.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  No custom payment methods yet. Create your first one on the
                  right.
                </div>
              ) : (
                paymentMethods.map((method) => (
                  <div
                    key={method.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-black text-slate-900">
                            {method.name}
                          </h3>
                          <PaymentMethodTypeLabel type={method.type} />
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                              method.is_active
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {method.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>

                        {method.phone ? (
                          <p className="mt-2 text-sm text-slate-600">
                            Phone: {method.phone}
                          </p>
                        ) : null}

                        {method.account_name ? (
                          <p className="mt-1 text-sm text-slate-600">
                            Account Name: {method.account_name}
                          </p>
                        ) : null}

                        {method.account_number ? (
                          <p className="mt-1 text-sm text-slate-600">
                            Account Number: {method.account_number}
                          </p>
                        ) : null}

                        {method.payment_link ? (
                          <p className="mt-1 break-all text-sm text-slate-600">
                            Payment Link: {method.payment_link}
                          </p>
                        ) : null}

                        {method.instructions ? (
                          <p className="mt-2 text-sm text-slate-500">
                            {method.instructions}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(method)}
                          className={
                            method.is_active
                              ? "ui-btn ui-btn--danger"
                              : "ui-btn ui-btn--success"
                          }
                        >
                          {method.is_active ? "Deactivate" : "Activate"}
                        </button>

                        <button
                          type="button"
                          onClick={() => startEditPayment(method)}
                          className="ui-btn ui-btn--secondary"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTargetPaymentMethodId(method.id)
                          }
                          className="ui-btn ui-btn--danger"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div
              id="osdoo-custom-payment-method-form"
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="mb-5">
                <h3 className="text-lg font-black text-slate-900">
                  {editingPaymentId
                    ? "Edit payment method"
                    : "Add payment method"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {ui.paymentMethodEditorSubcopy}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <Field label="Name">
                  <input
                    value={paymentForm.name}
                    onChange={(e) => updatePaymentForm("name", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="Whish Money"
                  />
                </Field>

                <Field label="Type">
                  <select
                    value={paymentForm.type}
                    onChange={(e) => updatePaymentForm("type", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                  >
                    <option value="manual">Manual / Traditional</option>
                    <option value="cod">Cash on Delivery</option>
                    <option value="whish_money">Whish Money</option>
                    <option value="card">Card / Gateway</option>
                  </select>
                </Field>

                <Field label="Phone">
                  <input
                    value={paymentForm.phone}
                    onChange={(e) => updatePaymentForm("phone", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="03xxxxxx"
                  />
                </Field>

                <Field label="Account Name">
                  <input
                    value={paymentForm.account_name}
                    onChange={(e) =>
                      updatePaymentForm("account_name", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder={ui.accountNamePlaceholder}
                  />
                </Field>

                <Field label="Account Number">
                  <input
                    value={paymentForm.account_number}
                    onChange={(e) =>
                      updatePaymentForm("account_number", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="IBAN / Account / Wallet Number"
                  />
                </Field>

                <Field label="Payment Link">
                  <input
                    value={paymentForm.payment_link}
                    onChange={(e) =>
                      updatePaymentForm("payment_link", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="https://..."
                  />
                </Field>

                <Field label="Instructions">
                  <textarea
                    value={paymentForm.instructions}
                    onChange={(e) =>
                      updatePaymentForm("instructions", e.target.value)
                    }
                    rows={3}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                    placeholder="Explain to the customer how to pay."
                  />
                </Field>

                <Field label="Sort Order">
                  <input
                    type="number"
                    value={paymentForm.sort_order}
                    onChange={(e) =>
                      updatePaymentForm("sort_order", Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                  />
                </Field>

                <Toggle
                  label="Active"
                  hint="Enable or disable this payment method."
                  checked={paymentForm.is_active}
                  onChange={(e) =>
                    updatePaymentForm("is_active", e.target.checked)
                  }
                />
              </div>

              {paymentError ? (
                <div
                  className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  role="alert"
                >
                  {paymentError}
                </div>
              ) : null}

              {paymentSuccess ? (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  {paymentSuccess}
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handlePaymentSubmit}
                  disabled={paymentSaving}
                  className="ui-btn ui-btn--primary"
                >
                  {paymentSaving ? (
                    <>
                      <span
                        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                        aria-hidden
                      />
                      Saving…
                    </>
                  ) : editingPaymentId ? (
                    "Update payment method"
                  ) : (
                    "Create payment method"
                  )}
                </button>

                <button
                  type="button"
                  onClick={resetPaymentForm}
                  className="ui-btn ui-btn--secondary"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </SectionCard>
        </SettingsSectionGroup>

      {settingsFormDirty ? (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(15,23,42,0.1)] backdrop-blur-md"
          role="region"
          aria-label="Unsaved settings changes"
        >
          <div className="osdoo-settings-container flex flex-col gap-3 px-4 pt-3 sm:flex-row sm:items-center sm:justify-between sm:pt-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">Unsaved changes</p>
              <p className="text-xs text-slate-500">
                Applies to this page’s main form (branding, operations, delivery,
                checkout toggles, and Stripe in Payments). Custom payment
                methods below save with their own Create/Update, not this bar.
              </p>
              {error ? (
                <p
                  className="mt-2 text-sm font-medium text-red-800"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={handleDiscardSettings}
                disabled={saving}
                className="ui-btn ui-btn--secondary"
              >
                Discard changes
              </button>
              <button
                type="submit"
                form="osdoo-main-settings-form"
                disabled={saving}
                className="ui-btn ui-btn--primary font-bold"
              >
                {saving ? (
                  <>
                    <span
                      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                      aria-hidden
                    />
                    Saving…
                  </>
                ) : (
                  "Save settings"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}


