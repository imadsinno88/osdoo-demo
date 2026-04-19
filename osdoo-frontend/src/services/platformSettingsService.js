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
  pages_config: [
    {
      slug: "about",
      title: "About Us",
      subtitle: "Learn more about our restaurant ordering platform.",
      content:
        "We help restaurants publish branded menus, receive orders, and manage customer experiences from one connected platform.",
      published: true,
      seo_title: "About Us",
      seo_description: "Learn more about the platform.",
    },
    {
      slug: "contact",
      title: "Contact",
      subtitle: "Reach the platform support team.",
      content:
        "Use the support details configured by the platform owner to contact the team.",
      published: true,
      seo_title: "Contact",
      seo_description: "Contact platform support.",
    },
    {
      slug: "privacy",
      title: "Privacy Policy",
      subtitle: "How information is handled across the platform.",
      content:
        "This page can be edited from the platform settings area. Add your privacy policy before launch.",
      published: true,
      seo_title: "Privacy Policy",
      seo_description: "Read the platform privacy policy.",
    },
    {
      slug: "terms",
      title: "Terms of Use",
      subtitle: "Usage terms for restaurants and customers.",
      content:
        "This page can be edited from the platform settings area. Add your terms of use before launch.",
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
