import api from "./api";

export const DEFAULT_PLATFORM_BRANDING = {
  platform_name: "Osdoo",
  platform_logo: "",
  platform_favicon: "",
  brand_display_mode: "logo_and_text",
  header_logo_position: "left",
  footer_logo_position: "left",
  support_email: "",
  support_phone: "",
  facebook_url: "",
  instagram_url: "",
  whatsapp_url: "",
  x_url: "",
  linkedin_url: "",
  tiktok_url: "",
  website_url: "",
  homepage_variant: "A",
  hero_title: "",
  hero_subtitle: "",
  hero_cta_text: "",
  hero_cta_secondary: "",
  show_features_section: true,
  show_restaurants_section: true,
  show_pricing_section: true,
  primary_color: "#14B8A6",
  secondary_color: "#0F172A",
  show_social_links: true,
  footer_text: "",
  show_footer: true,
  show_footer_links: true,
  homepage_sections: [
    { key: "hero", enabled: true },
    { key: "features", enabled: true },
    { key: "restaurants", enabled: true },
    { key: "pricing", enabled: true },
    { key: "cta", enabled: true },
    { key: "footer", enabled: true },
  ],
  show_admin_restaurants_total: true,
  show_admin_restaurants_active: true,
  show_admin_restaurants_disabled: true,
  show_admin_restaurants_verified: true,
  show_public_restaurants_stats: true,
  stripe_publishable_key: "",
  stripe_secret_key: "",
  stripe_webhook_secret: "",
  // Public Marketplace (Discover page) — hero
  public_marketplace_enabled: true,
  public_marketplace_heading: "",
  public_marketplace_subheading: "",
  public_marketplace_search_placeholder: "",
  public_marketplace_show_location_label: true,
  // Categories
  public_marketplace_show_categories: true,
  public_marketplace_category_order: [],
  // Promo hero banner
  public_marketplace_show_hero_promo: true,
  public_marketplace_hero_promo_label: "",
  public_marketplace_hero_promo_title: "",
  public_marketplace_hero_promo_subtitle: "",
  public_marketplace_hero_promo_cta_text: "",
  public_marketplace_hero_promo_cta_target: "",
  public_marketplace_hero_promo_image: "",
  public_marketplace_promo_banners: [],
  promo_banners: [],
  discover_categories: [],
  discover_sections: [],
  // Deals carousel
  public_marketplace_show_deals_carousel: true,
  public_marketplace_deals_title: "",
  public_marketplace_deals_subtitle: "",
  public_marketplace_deals_limit: 6,
  // Listings display
  public_marketplace_show_featured_section: true,
  public_marketplace_show_sponsored_section: true,
  public_marketplace_show_rating: true,
  public_marketplace_show_review_count: true,
  public_marketplace_show_delivery_time: true,
  public_marketplace_show_price_level: true,
  public_marketplace_show_tags: true,
  platform_delivery_pricing_mode: "both",
  platform_delivery_price_per_km: 1,
  platform_minimum_delivery_fee: 0,
  platform_max_delivery_distance_km: "",
  platform_flat_delivery_fee: 0,
  enable_map_picker: false,
  google_maps_api_key: "",
  maintenance_enabled: false,
  maintenance_title: "",
  maintenance_message: "",
  maintenance_support_text: "",
  maintenance_allow_admin_access: true,
  maintenance_allow_owner_access: false,
  pages_config: [
    {
      slug: "about",
      title: "About Us",
      subtitle: "A modern ordering platform for restaurants and their customers.",
      content:
        "Our platform helps restaurants present a professional digital menu, accept customer orders, and manage day-to-day operations from one connected dashboard.\n\nBuilt for modern hospitality teams, it brings together branded menus, order tracking, customer-friendly checkout, and restaurant management tools in a clean SaaS experience.",
      published: true,
      seo_title: "About Us",
      seo_description: "Learn more about the platform.",
    },
    {
      slug: "contact",
      title: "Contact",
      subtitle: "Get in touch with the platform team.",
      content:
        "Have a question about restaurant onboarding, subscriptions, or platform support? Use the contact details below and our team will help you with the next step.",
      published: true,
      seo_title: "Contact",
      seo_description: "Contact platform support.",
    },
    {
      slug: "privacy",
      title: "Privacy Policy",
      subtitle: "How information is handled across the platform.",
      content:
        "We respect the privacy of restaurants and customers using this platform. Information submitted through menus, checkout forms, account registration, and support channels is used to provide ordering, account management, communication, and platform support.\n\nRestaurant and customer data should be handled responsibly by platform operators and restaurant owners. This page can be customized from the platform settings area to match the final business, legal, and regional requirements of the marketplace.",
      published: true,
      seo_title: "Privacy Policy",
      seo_description: "Read the platform privacy policy.",
    },
    {
      slug: "terms",
      title: "Terms of Use",
      subtitle: "Usage terms for restaurants and customers.",
      content:
        "By using this platform, restaurants and customers agree to use the service responsibly and only for lawful ordering, menu management, subscription, and restaurant operations purposes.\n\nRestaurants are responsible for the accuracy of their menus, prices, availability, fulfillment, and customer communication. Platform operators can customize these terms from the platform settings area to reflect the final commercial and legal policies of the business.",
      published: true,
      seo_title: "Terms of Use",
      seo_description: "Read the platform terms of use.",
    },
  ],
};

let cachedPublicSettings = null;
let pendingPublicSettingsRequest = null;

function normalizeSettings(settings) {
  const brandDisplayMode = ["logo_only", "text_only", "logo_and_text"].includes(
    settings?.brand_display_mode
  )
    ? settings.brand_display_mode
    : DEFAULT_PLATFORM_BRANDING.brand_display_mode;
  const headerLogoPosition = ["left", "center"].includes(
    settings?.header_logo_position
  )
    ? settings.header_logo_position
    : DEFAULT_PLATFORM_BRANDING.header_logo_position;
  const footerLogoPosition = ["left", "center"].includes(
    settings?.footer_logo_position
  )
    ? settings.footer_logo_position
    : DEFAULT_PLATFORM_BRANDING.footer_logo_position;

  return {
    ...DEFAULT_PLATFORM_BRANDING,
    ...(settings || {}),
    platform_name:
      String(settings?.platform_name || "").trim() ||
      DEFAULT_PLATFORM_BRANDING.platform_name,
    homepage_variant: ["A", "B", "C"].includes(settings?.homepage_variant)
      ? settings.homepage_variant
      : DEFAULT_PLATFORM_BRANDING.homepage_variant,
    primary_color:
      /^#[0-9A-Fa-f]{6}$/.test(String(settings?.primary_color || ""))
        ? settings.primary_color
        : DEFAULT_PLATFORM_BRANDING.primary_color,
    secondary_color:
      /^#[0-9A-Fa-f]{6}$/.test(String(settings?.secondary_color || ""))
        ? settings.secondary_color
        : DEFAULT_PLATFORM_BRANDING.secondary_color,
    brand_display_mode: brandDisplayMode,
    header_logo_position: headerLogoPosition,
    footer_logo_position: footerLogoPosition,
    show_features_section: settings?.show_features_section !== false,
    show_restaurants_section: settings?.show_restaurants_section !== false,
    show_pricing_section: settings?.show_pricing_section !== false,
    show_social_links: settings?.show_social_links !== false,
    show_footer: settings?.show_footer !== false,
    show_footer_links: settings?.show_footer_links !== false,
    homepage_sections: Array.isArray(settings?.homepage_sections)
      ? settings.homepage_sections
      : DEFAULT_PLATFORM_BRANDING.homepage_sections,
    pages_config: Array.isArray(settings?.pages_config)
      ? settings.pages_config
      : DEFAULT_PLATFORM_BRANDING.pages_config,
    show_admin_restaurants_total:
      settings?.show_admin_restaurants_total !== false,
    show_admin_restaurants_active:
      settings?.show_admin_restaurants_active !== false,
    show_admin_restaurants_disabled:
      settings?.show_admin_restaurants_disabled !== false,
    show_admin_restaurants_verified:
      settings?.show_admin_restaurants_verified !== false,
    show_public_restaurants_stats:
      settings?.show_public_restaurants_stats !== false,
    stripe_publishable_key: String(settings?.stripe_publishable_key || ""),
    stripe_secret_key: String(settings?.stripe_secret_key || ""),
    stripe_webhook_secret: String(settings?.stripe_webhook_secret || ""),
    // Public Marketplace normalization (permissive, safe defaults) --------
    public_marketplace_enabled: settings?.public_marketplace_enabled !== false,
    public_marketplace_heading: String(settings?.public_marketplace_heading || ""),
    public_marketplace_subheading: String(settings?.public_marketplace_subheading || ""),
    public_marketplace_search_placeholder: String(
      settings?.public_marketplace_search_placeholder || ""
    ),
    public_marketplace_show_location_label:
      settings?.public_marketplace_show_location_label !== false,
    public_marketplace_show_categories:
      settings?.public_marketplace_show_categories !== false,
    public_marketplace_category_order: Array.isArray(
      settings?.public_marketplace_category_order
    )
      ? settings.public_marketplace_category_order
          .map((value) => String(value || "").trim())
          .filter(Boolean)
      : [],
    public_marketplace_show_hero_promo:
      settings?.public_marketplace_show_hero_promo !== false,
    public_marketplace_hero_promo_label: String(
      settings?.public_marketplace_hero_promo_label || ""
    ),
    public_marketplace_hero_promo_title: String(
      settings?.public_marketplace_hero_promo_title || ""
    ),
    public_marketplace_hero_promo_subtitle: String(
      settings?.public_marketplace_hero_promo_subtitle || ""
    ),
    public_marketplace_hero_promo_cta_text: String(
      settings?.public_marketplace_hero_promo_cta_text || ""
    ),
    public_marketplace_hero_promo_cta_target: String(
      settings?.public_marketplace_hero_promo_cta_target || ""
    ),
    public_marketplace_hero_promo_image: String(
      settings?.public_marketplace_hero_promo_image || ""
    ),
    promo_banners: (() => {
      const source = Array.isArray(settings?.promo_banners)
        ? settings.promo_banners
        : Array.isArray(settings?.public_marketplace_promo_banners)
        ? settings.public_marketplace_promo_banners
        : [];
      return source
        .map((banner, index) => ({
          image: String(banner?.image || ""),
          title: String(banner?.title || ""),
          subtitle: String(banner?.subtitle || ""),
          cta_text: String(banner?.cta_text || ""),
          cta_link: String(banner?.cta_link || ""),
          active: banner?.active !== false,
          order: Number.isFinite(Number(banner?.order ?? banner?.sort_order))
            ? Number(banner.order ?? banner.sort_order)
            : index + 1,
        }))
        .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    })(),
    public_marketplace_promo_banners: (() => {
      const source = Array.isArray(settings?.promo_banners)
        ? settings.promo_banners
        : Array.isArray(settings?.public_marketplace_promo_banners)
        ? settings.public_marketplace_promo_banners
        : [];
      return source
        .map((banner, index) => ({
          image: String(banner?.image || ""),
          title: String(banner?.title || ""),
          subtitle: String(banner?.subtitle || ""),
          cta_text: String(banner?.cta_text || ""),
          cta_link: String(banner?.cta_link || ""),
          active: banner?.active !== false,
          order: Number.isFinite(Number(banner?.order ?? banner?.sort_order))
            ? Number(banner.order ?? banner.sort_order)
            : index + 1,
        }))
        .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    })(),
    discover_categories: Array.isArray(settings?.discover_categories)
      ? settings.discover_categories
          .map((row, index) => ({
            id: String(row?.id || `cat-${index + 1}`),
            name: String(row?.name || "").trim(),
            key: String(row?.key || "").trim(),
            image: String(row?.image || "").trim(),
            active: row?.active !== false,
            order: Number.isFinite(Number(row?.order))
              ? Number(row.order)
              : index + 1,
          }))
          .filter((row) => row.name && row.key)
          .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
      : [],
    discover_sections: Array.isArray(settings?.discover_sections)
      ? settings.discover_sections
          .map((row, index) => ({
            id: String(row?.id || `section-${index + 1}`).trim(),
            title: String(row?.title || "").trim(),
            subtitle: String(row?.subtitle || "").trim(),
            type: (() => {
              const raw = String(row?.type || "featured")
                .trim()
                .toLowerCase();
              if (raw === "store") return "stores";
              if (raw === "markets") return "grocery";
              if (
                [
                  "featured",
                  "restaurants",
                  "stores",
                  "grocery",
                  "hybrid",
                  "custom",
                ].includes(raw)
              ) {
                return raw;
              }
              return "featured";
            })(),
            style: (() => {
              const raw = String(row?.style || "carousel")
                .trim()
                .toLowerCase();
              return ["carousel", "grid", "compact"].includes(raw)
                ? raw
                : "carousel";
            })(),
            business_ids: (() => {
              const source = Array.isArray(row?.business_ids)
                ? row.business_ids
                : Array.isArray(row?.businessIds)
                ? row.businessIds
                : typeof row?.business_ids === "string"
                ? row.business_ids.split(",")
                : typeof row?.businessIds === "string"
                ? row.businessIds.split(",")
                : [];
              return source
                .map((id) => Number(id))
                .filter((id) => Number.isFinite(id) && id > 0);
            })(),
            active: row?.active !== false,
            order: Number.isFinite(Number(row?.order))
              ? Number(row.order)
              : index + 1,
          }))
          .filter((row) => row.title)
          .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
      : [],
    public_marketplace_show_deals_carousel:
      settings?.public_marketplace_show_deals_carousel !== false,
    public_marketplace_deals_title: String(
      settings?.public_marketplace_deals_title || ""
    ),
    public_marketplace_deals_subtitle: String(
      settings?.public_marketplace_deals_subtitle || ""
    ),
    public_marketplace_deals_limit: (() => {
      const raw = Number(settings?.public_marketplace_deals_limit);
      if (!Number.isFinite(raw) || raw < 1) return 6;
      if (raw > 24) return 24;
      return Math.floor(raw);
    })(),
    public_marketplace_show_featured_section:
      settings?.public_marketplace_show_featured_section !== false,
    public_marketplace_show_sponsored_section:
      settings?.public_marketplace_show_sponsored_section !== false,
    public_marketplace_show_rating:
      settings?.public_marketplace_show_rating !== false,
    public_marketplace_show_review_count:
      settings?.public_marketplace_show_review_count !== false,
    public_marketplace_show_delivery_time:
      settings?.public_marketplace_show_delivery_time !== false,
    public_marketplace_show_price_level:
      settings?.public_marketplace_show_price_level !== false,
    public_marketplace_show_tags:
      settings?.public_marketplace_show_tags !== false,
    platform_delivery_pricing_mode: (() => {
      const m = String(settings?.platform_delivery_pricing_mode || "both")
        .toLowerCase()
        .trim();
      return m === "owner_only" || m === "platform_only" || m === "both"
        ? m
        : "both";
    })(),
    platform_delivery_price_per_km: (() => {
      const raw = Number(settings?.platform_delivery_price_per_km);
      return Number.isFinite(raw) && raw >= 0 ? raw : 1;
    })(),
    platform_minimum_delivery_fee: (() => {
      const raw = Number(settings?.platform_minimum_delivery_fee);
      return Number.isFinite(raw) && raw >= 0 ? raw : 0;
    })(),
    platform_max_delivery_distance_km:
      settings?.platform_max_delivery_distance_km != null &&
      settings?.platform_max_delivery_distance_km !== ""
        ? String(settings.platform_max_delivery_distance_km)
        : "",
    platform_flat_delivery_fee: (() => {
      const raw = Number(settings?.platform_flat_delivery_fee);
      return Number.isFinite(raw) && raw >= 0 ? raw : 0;
    })(),
    enable_map_picker: settings?.enable_map_picker === true,
    google_maps_api_key: String(settings?.google_maps_api_key || "").trim(),
    maintenance_enabled: settings?.maintenance_enabled === true,
    maintenance_title: String(settings?.maintenance_title || ""),
    maintenance_message: String(settings?.maintenance_message || ""),
    maintenance_support_text: String(
      settings?.maintenance_support_text || ""
    ),
    maintenance_allow_admin_access:
      settings?.maintenance_allow_admin_access !== false,
    maintenance_allow_owner_access:
      settings?.maintenance_allow_owner_access === true,
  };
}

export async function getPublicPlatformSettings({ force = false } = {}) {
  if (!force && cachedPublicSettings) {
    return cachedPublicSettings;
  }

  if (!force && pendingPublicSettingsRequest) {
    return pendingPublicSettingsRequest;
  }

  pendingPublicSettingsRequest = api
    .get("/platform/settings")
    .then((response) => {
      cachedPublicSettings = normalizeSettings(response?.data?.settings);
      return cachedPublicSettings;
    })
    .catch((error) => {
      console.warn("Failed to load platform settings:", error);
      cachedPublicSettings = DEFAULT_PLATFORM_BRANDING;
      return cachedPublicSettings;
    })
    .finally(() => {
      pendingPublicSettingsRequest = null;
    });

  return pendingPublicSettingsRequest;
}

export async function getAdminPlatformSettings() {
  const response = await api.get("/admin/platform-settings");
  return normalizeSettings(response?.data?.settings);
}

export async function updateAdminPlatformSettings(payload) {
  const response = await api.put("/admin/platform-settings", payload);
  cachedPublicSettings = normalizeSettings(response?.data?.settings);
  return cachedPublicSettings;
}

