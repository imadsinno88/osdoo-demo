import api from "./api";

export const DEFAULT_PLATFORM_BRANDING = {
  platform_name: "Osdoo",
  platform_logo: "",
  platform_favicon: "",
  support_email: "",
  support_phone: "",
  facebook_url: "",
  instagram_url: "",
  whatsapp_url: "",
  x_url: "",
  linkedin_url: "",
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
};

let cachedPublicSettings = null;
let pendingPublicSettingsRequest = null;

function normalizeSettings(settings) {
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
    show_features_section: settings?.show_features_section !== false,
    show_restaurants_section: settings?.show_restaurants_section !== false,
    show_pricing_section: settings?.show_pricing_section !== false,
    show_social_links: settings?.show_social_links !== false,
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
