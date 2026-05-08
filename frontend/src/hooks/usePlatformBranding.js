import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PLATFORM_BRANDING,
  getPublicPlatformSettings,
} from "../services/platformSettingsService";
import { normalizeMediaUrl } from "../utils/mediaUrl";

function applyFavicon(href) {
  const value = String(href || "").trim();
  if (!value || typeof document === "undefined") return;

  let link = document.querySelector("link[rel='icon']");

  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }

  link.href = value;
}

function applyDocumentTitle(title) {
  if (typeof document === "undefined") return;
  const value = String(title || "").trim();
  if (!value) return;
  document.title = value;
}

function applyThemeColors(primary, secondary) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const p = String(primary || "").trim();
  const s = String(secondary || "").trim();
  if (p) root.style.setProperty("--color-primary", p);
  if (s) root.style.setProperty("--color-secondary", s);
}

export function usePlatformBranding() {
  const [branding, setBranding] = useState(DEFAULT_PLATFORM_BRANDING);

  useEffect(() => {
    let alive = true;

    getPublicPlatformSettings().then((settings) => {
      if (!alive) return;
      setBranding(settings);
      applyFavicon(
        normalizeMediaUrl(settings?.platform_favicon || settings?.favicon_url)
      );
      applyDocumentTitle(
        settings?.platform_name || DEFAULT_PLATFORM_BRANDING.platform_name
      );
      applyThemeColors(
        settings?.primary_color || DEFAULT_PLATFORM_BRANDING.primary_color,
        settings?.secondary_color || DEFAULT_PLATFORM_BRANDING.secondary_color
      );
    });

    return () => {
      alive = false;
    };
  }, []);

  const socialLinks = useMemo(() => {
    if (!branding.show_social_links) {
      return [];
    }

    return [
      { key: "facebook_url", label: "Facebook", url: branding.facebook_url },
      { key: "instagram_url", label: "Instagram", url: branding.instagram_url },
      { key: "whatsapp_url", label: "WhatsApp", url: branding.whatsapp_url },
      { key: "x_url", label: "X", url: branding.x_url },
      { key: "linkedin_url", label: "LinkedIn", url: branding.linkedin_url },
      { key: "tiktok_url", label: "TikTok", url: branding.tiktok_url },
      { key: "website_url", label: "Website", url: branding.website_url },
    ].filter((link) => String(link.url || "").trim() !== "");
  }, [branding]);

  const platformName =
    branding.platform_name || DEFAULT_PLATFORM_BRANDING.platform_name;
  const platformLogo = normalizeMediaUrl(
    branding.platform_logo || branding.logo_url || ""
  );
  const brandDisplayMode =
    branding.brand_display_mode || DEFAULT_PLATFORM_BRANDING.brand_display_mode;
  const showBrandLogo = brandDisplayMode !== "text_only" && Boolean(platformLogo);
  const showBrandText = brandDisplayMode !== "logo_only" || !platformLogo;

  return {
    branding,
    platformName,
    platformLogo,
    brandDisplayMode,
    showBrandLogo,
    showBrandText,
    primaryColor: branding.primary_color || DEFAULT_PLATFORM_BRANDING.primary_color,
    secondaryColor:
      branding.secondary_color || DEFAULT_PLATFORM_BRANDING.secondary_color,
    socialLinks,
  };
}
