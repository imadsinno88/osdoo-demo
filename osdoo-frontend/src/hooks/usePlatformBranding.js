import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PLATFORM_BRANDING,
  getPublicPlatformSettings,
} from "../services/platformSettingsService";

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

export function usePlatformBranding() {
  const [branding, setBranding] = useState(DEFAULT_PLATFORM_BRANDING);

  useEffect(() => {
    let alive = true;

    getPublicPlatformSettings().then((settings) => {
      if (!alive) return;
      setBranding(settings);
      applyFavicon(settings?.platform_favicon);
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
  const platformLogo = branding.platform_logo || "";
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
