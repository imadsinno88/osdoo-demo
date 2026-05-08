import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { useCart } from "../context/CartContext";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import { getMenuTheme } from "../utils/menuTheme";
import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../utils/currency";
import {
  normalizeBusinessMode,
  BUSINESS_MODES,
  getPublicStorefrontSearchPlaceholder,
} from "../utils/businessMode";
import { normalizeMediaUrl } from "../utils/mediaUrl";
import PublicTopBar from "../components/public/PublicTopBar";
import ShareModeButton from "../components/public/ShareModeButton";
import ShareViewHeader from "../components/public/ShareViewHeader";
import MenuImageLightbox from "../components/public/MenuImageLightbox";
import DeliveryLocationSheet from "../components/delivery/DeliveryLocationSheet";
import MenuItemCard from "../components/menu/MenuItemCard";
import VerifiedBadge from "../components/VerifiedBadge";
import { useCustomerCheckoutContext } from "../hooks/useCustomerCheckoutContext";
import { useDeliveryLocation } from "../context/DeliveryLocationContext";
import { getDeliveryLocationTopbarCopy } from "../utils/deliveryLocationStorage";
import { resolveMapPickerPolicy } from "../utils/mapPolicy";
import { getPublicPlatformSettings } from "../services/platformSettingsService";
import MenuLayoutRenderer, { NEW_LAYOUT_TEMPLATES } from "../menu/MenuLayoutRenderer";
import HybridModeTabs from "../components/public/HybridModeTabs";

function primaryMoney(amount, settings) {
  return formatMoney(Number(amount || 0), getPrimaryCurrencyCode(settings));
}

function getThemeColor(type, themeInput) {
  const theme = typeof type === "string" ? themeInput : type;
  const key = typeof type === "string" ? type : themeInput;
  const palette = theme?.palette || {};
  const map = {
    primary: theme?.primaryColor || "var(--color-primary)",
    accent: theme?.accentColor || "#0284c7",
    text: palette.text || "#0f172a",
    muted: palette.muted || "#64748b",
    surface: palette.surface || "#ffffff",
  };
  return map[key] || map.text;
}

function getPriceColor(theme, template) {
  const t = String(template || "").toLowerCase();
  if (t === "bold") return getThemeColor(theme, "accent");
  if (t === "dark_premium" || theme?.dark) return "#ffffff";
  return getThemeColor(theme, "primary");
}

function getCartLineBaseId(line) {
  if (line?.item_id != null) return String(line.item_id);
  if (line?.product_id != null) return String(line.product_id);
  if (line?.menu_item_id != null) return String(line.menu_item_id);
  const lineId = String(line?.id ?? "");
  if (!lineId) return "";
  return lineId.split("-")[0];
}

function lineBelongsToItem(line, itemId) {
  const baseId = String(itemId ?? "");
  if (!baseId) return false;
  const lineId = String(line?.id ?? "");
  const lineBaseId = getCartLineBaseId(line);
  return lineId === baseId || lineId.startsWith(`${baseId}-`) || lineBaseId === baseId;
}

function getCartStateForItem(cart, item) {
  const itemId = item?.id;
  const lines = (Array.isArray(cart) ? cart : []).filter((line) => lineBelongsToItem(line, itemId));
  const quantity = lines.reduce((sum, line) => sum + Number(line?.quantity || 0), 0);
  const primaryLine =
    lines.find((line) => String(line?.id ?? "") === String(itemId ?? "")) || lines[0] || null;
  const hasConfiguredLines = lines.some(
    (line) => Array.isArray(line?.selected_options) && line.selected_options.length > 0
  );

  return {
    lines,
    quantity,
    primaryLineId: primaryLine?.id ?? null,
    hasConfiguredLines,
  };
}

/**
 * Currency System — Phase C2 (Display Layer).
 *
 * Small, theme-aware presentational helper. Reads the additive
 * currency fields shipped by PublicMenuController (no new endpoint,
 * no client-side conversion for totals that get submitted to the
 * backend). Returns null when the secondary currency is disabled or
 * the exchange rate is missing — in which case the UI collapses back
 * to the unchanged single-line price it always rendered.
 */
function SecondaryPrice({ amount, restaurant, theme, className = "" }) {
  const label = getSecondaryDisplay(amount, restaurant);
  if (!label) return null;

  return (
    <span
      className={`block text-[11px] font-semibold leading-tight ${className}`.trim()}
      style={{ color: theme?.palette?.muted ?? "#94a3b8" }}
    >
      {label}
    </span>
  );
}

function pickFirstMediaUrl(...candidates) {
  for (const c of candidates) {
    if (c == null) continue;
    const s = String(c).trim();
    if (s) return normalizeMediaUrl(s);
  }
  return "";
}

function getItemImage(item) {
  return pickFirstMediaUrl(item?.image, item?.photo, item?.thumbnail);
}

function getRestaurantCoverUrl(restaurant) {
  if (!restaurant) return "";
  return pickFirstMediaUrl(
    restaurant.cover_image,
    restaurant.cover_image_url,
    restaurant.cover_url,
    restaurant.cover
  );
}

function getRestaurantLogo(restaurant) {
  if (!restaurant) return "";
  return pickFirstMediaUrl(
    restaurant.logo,
    restaurant.logo_url,
    restaurant.image,
    restaurant.image_url
  );
}

function parseTimeToMinutes(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatScheduleTime(value) {
  const minutes = parseTimeToMinutes(value);
  if (minutes == null) return "";

  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

function getRestaurantLocalMinutes(restaurant, date = new Date()) {
  const timezone =
    restaurant?.timezone ||
    restaurant?.time_zone ||
    restaurant?.restaurant_timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    }).formatToParts(date);

    const hours = Number(parts.find((part) => part.type === "hour")?.value);
    const minutes = Number(parts.find((part) => part.type === "minute")?.value);

    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      return hours * 60 + minutes;
    }
  } catch (error) {
    console.warn("Failed to resolve restaurant local time:", error);
  }

  return date.getHours() * 60 + date.getMinutes();
}

function getEffectiveRestaurantOpenState(restaurant, now = new Date()) {
  if (typeof restaurant?.is_open === "boolean") {
    return restaurant.is_open;
  }

  const openingMinutes = parseTimeToMinutes(restaurant?.opening_time);
  const closingMinutes = parseTimeToMinutes(restaurant?.closing_time);

  if (openingMinutes == null || closingMinutes == null) {
    return true;
  }

  const currentMinutes = getRestaurantLocalMinutes(restaurant, now);

  if (openingMinutes === closingMinutes) return true;

  if (openingMinutes < closingMinutes) {
    return currentMinutes >= openingMinutes && currentMinutes <= closingMinutes;
  }

  return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
}

function normalizeItemGroupsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.groups)) return payload.groups;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.groups)) return payload.data.groups;
  return [];
}

function normalizeContactUrl(value, type = "url") {
  const text = String(value || "").trim();
  if (!text) return "";
  if (type === "phone") return `tel:${text}`;
  if (type === "email") return `mailto:${text}`;
  if (type === "whatsapp") {
    const digits = text.replace(/[^\d+]/g, "");
    return digits ? `https://wa.me/${digits.replace(/^\+/, "")}` : text;
  }
  if (/^https?:\/\//i.test(text)) return text;
  return `https://${text}`;
}

function Icon({ name, className = "h-5 w-5" }) {
  const iconProps = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  const icons = {
    phone: (
      <>
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.77.62 2.61a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.47-1.19a2 2 0 0 1 2.11-.45c.84.29 1.71.5 2.61.62A2 2 0 0 1 22 16.92Z" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M20.52 11.62a8.5 8.5 0 0 1-12.65 7.42L3 20l.98-4.75A8.5 8.5 0 1 1 20.52 11.62Z" />
        <path d="M9.2 8.9c.17 3.02 2.5 5.36 5.9 6.1l1.15-1.15c.29-.29.33-.75.09-1.08l-.75-1.03a.83.83 0 0 0-1.02-.28l-.95.43a4.96 4.96 0 0 1-1.99-1.99l.43-.95a.83.83 0 0 0-.28-1.02l-1.03-.75a.83.83 0 0 0-1.08.09L8.52 8.42c-.16.16-.25.36-.24.58Z" />
      </>
    ),
    email: (
      <>
        <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
        <path d="m22 6-10 7L2 6" />
      </>
    ),
    address: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    hours: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    instagram: (
      <>
        <rect width="18" height="18" x="3" y="3" rx="5" />
        <circle cx="12" cy="12" r="3.2" />
        <path d="M17.5 6.5h.01" />
      </>
    ),
    facebook: (
      <>
        <path d="M15 8h-2a2 2 0 0 0-2 2v2H9v3h2v6h3v-6h2.2l.8-3H14v-2a.7.7 0 0 1 .7-.7H17V6h-2Z" />
      </>
    ),
    tiktok: (
      <>
        <path d="M14 3v10.5a4.5 4.5 0 1 1-4.5-4.5" />
        <path d="M14 3c.7 3.2 2.6 5.1 6 5.5" />
      </>
    ),
    website: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18" />
        <path d="M12 3a14 14 0 0 0 0 18" />
      </>
    ),
    menu_grid: (
      <>
        <rect x="4.5" y="5" width="5" height="5" rx="1" />
        <rect x="14.5" y="5" width="5" height="5" rx="1" />
        <rect x="4.5" y="14" width="5" height="5" rx="1" />
        <rect x="14.5" y="14" width="5" height="5" rx="1" />
      </>
    ),
  };

  return <svg {...iconProps}>{icons[name] || icons.website}</svg>;
}

function RestaurantInitial({ name = "R", className = "h-16 w-16", theme }) {
  const letter = String(name).trim().charAt(0).toUpperCase() || "R";
  return (
    <div
      className={`flex ${className} items-center justify-center rounded-[inherit] text-2xl font-black shadow-sm`}
      style={{
        backgroundColor: `${getThemeColor(theme, "primary")}16`,
        color: getThemeColor(theme, "primary"),
      }}
    >
      {letter}
    </div>
  );
}

function LogoMark({ logo, name, theme, stories, onOpenStory, size = "h-16 w-16" }) {
  return (
    <button
      type="button"
      onClick={onOpenStory}
      disabled={!stories.length}
      className={`relative z-20 shrink-0 ${theme.logo.className} ${
        stories.length
          ? "bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-400 p-[4px] shadow-[0_0_0_4px_rgba(255,255,255,0.95),0_18px_45px_rgba(244,63,94,0.34)]"
          : "p-0"
      }`}
    >
      <div
        className={`overflow-hidden border p-[3px] shadow-[0_18px_45px_rgba(15,23,42,0.20)] ring-4 backdrop-blur-md ${
          stories.length ? "ring-white" : "ring-white/90"
        } ${theme.logo.className}`}
        style={{
          ...theme.logo.style,
          backgroundColor: "rgba(255,255,255,0.96)",
          borderColor: stories.length ? "rgba(255,255,255,0.95)" : theme.logo.style?.borderColor,
        }}
      >
        {logo ? (
          <img src={logo} alt={name} className={`${size} rounded-[inherit] object-cover`} />
        ) : (
          <RestaurantInitial name={name} className={size} theme={theme} />
        )}
      </div>
    </button>
  );
}

function MenuStats({ theme, categoriesCount, itemsCount, itemCount, subtotal, restaurant }) {
  const entries = [
    ["Categories", categoriesCount],
    ["Items", itemsCount],
    ["Cart", itemCount],
    ["Subtotal", primaryMoney(subtotal, restaurant)],
  ];

  return (
    <div
      className={`border px-3 py-3 sm:px-4 ${theme.card.className}`}
      style={{
        ...theme.card.style,
        backgroundColor: theme.dark ? theme.palette.soft : theme.palette.surface,
      }}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {entries.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border px-3 py-2.5"
            style={{
              backgroundColor: theme.dark ? theme.palette.soft : theme.palette.surface,
              borderColor: theme.palette.border,
            }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: theme.palette.muted }}>
              {label}
            </p>
            <p className="mt-1 truncate text-sm font-black sm:text-base" style={{ color: theme.palette.text }}>
              {value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function getHeroVariantConfig(theme) {
  const variant = String(theme?.header || "modern_cover");
  const map = {
    modern_cover: {
      /* ~176px mobile (150–180px target); desktop sm:unchanged */
      coverHeight: "h-[11rem] sm:h-44",
      panelClass: "mt-1.5 border px-3 py-2.5 sm:px-4 sm:py-3",
      contentClass: "flex flex-col items-center gap-1.5",
      alignClass: "text-center",
      logoSize: "h-16 w-16 sm:h-20 sm:w-20",
      logoOffset: "-mt-10 sm:-mt-12",
    },
    split: {
      coverHeight: "h-[11rem] sm:h-48",
      panelClass: "mt-1.5 border px-3 py-2.5 sm:px-5 sm:py-3.5",
      contentClass: "flex flex-col items-center gap-1.5 text-center",
      alignClass: "text-center",
      logoSize: "h-16 w-16 sm:h-20 sm:w-20",
      logoOffset: "-mt-10 sm:-mt-12",
    },
    compact_top: {
      coverHeight: "min-h-[150px] h-[9.5rem] sm:h-28",
      panelClass: "mt-1.5 border px-3 py-2 sm:px-4 sm:py-2.5",
      contentClass: "flex flex-col items-center gap-1.5",
      alignClass: "text-center",
      logoSize: "h-14 w-14 sm:h-16 sm:w-16",
      logoOffset: "-mt-8 sm:-mt-9",
    },
    dark_hero: {
      coverHeight: "h-[11rem] sm:h-48",
      panelClass: "mt-1.5 border px-3 py-2.5 sm:px-4 sm:py-3.5",
      contentClass: "flex flex-col items-center gap-1.5",
      alignClass: "text-center",
      logoSize: "h-16 w-16 sm:h-20 sm:w-20",
      logoOffset: "-mt-10 sm:-mt-12",
    },
    centered_elegant: {
      coverHeight: "h-[10.5rem] sm:h-40",
      panelClass: "mt-1.5 border px-3 py-2.5 sm:px-4 sm:py-3",
      contentClass: "flex flex-col items-center gap-1.5",
      alignClass: "text-center",
      logoSize: "h-16 w-16 sm:h-20 sm:w-20",
      logoOffset: "-mt-10 sm:-mt-12",
    },
    mado_market: {
      coverHeight: "min-h-[150px] h-[9.5rem] sm:h-32",
      panelClass: "mt-1.5 border px-3 py-2 sm:px-4 sm:py-2.5",
      contentClass: "flex flex-col items-center gap-1.5 text-center",
      alignClass: "text-center",
      logoSize: "h-14 w-14 sm:h-16 sm:w-16",
      logoOffset: "-mt-8 sm:-mt-9",
    },
  };
  return map[variant] || map.modern_cover;
}

function Hero({
  theme,
  restaurantName,
  restaurantDescription,
  coverImage,
  restaurantLogo,
  isOpen,
  isVerified,
  stories,
  openStoryViewer,
  categoriesCount,
  itemsCount,
  itemCount,
  subtotal,
  restaurant,
}) {
  const hasCover = Boolean(coverImage);
  const description = String(restaurantDescription || "").trim() || "Welcome to our menu";
  const heroVariant = getHeroVariantConfig(theme);
  const infoSurface = theme.dark ? "rgba(15,23,42,0.84)" : "rgba(255,255,255,0.9)";
  const coverFallback = `linear-gradient(135deg, ${theme.primaryColor}24, ${theme.accentColor}18)`;
  const coverOverlay =
    theme.header === "dark_hero"
      ? "linear-gradient(180deg, rgba(2,6,23,0.72), rgba(2,6,23,0.35))"
      : theme.header === "compact_top"
        ? "linear-gradient(180deg, rgba(15,23,42,0.20), rgba(15,23,42,0.08))"
        : "linear-gradient(180deg, rgba(15,23,42,0.30), rgba(15,23,42,0.12))";
  const coverStyle = hasCover
    ? {
        ...theme.hero.style,
        backgroundImage: `${coverOverlay}, url(${coverImage})`,
        backgroundPosition: "center",
        backgroundSize: "cover",
      }
    : {
        ...theme.hero.style,
        background: coverFallback,
      };
  const statusPills = (
    <div className="flex flex-wrap justify-center gap-2">
      <span
        className="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em]"
        style={{
          backgroundColor: `${getThemeColor(theme, "primary")}18`,
          color: getThemeColor(theme, "primary"),
        }}
      >
        {isOpen ? "Open now" : "Closed"}
      </span>
      <span
        className="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em]"
        style={{
          backgroundColor: theme.dark ? "rgba(255,255,255,0.10)" : `${theme.accentColor}16`,
          color: theme.dark ? "#ffffff" : theme.accentColor,
        }}
      >
        {theme.label}
      </span>
    </div>
  );

  return (
    <section className="relative">
      <div
        className={`relative overflow-hidden border shadow-[0_6px_24px_rgba(15,23,42,0.07)] ${heroVariant.coverHeight} ${theme.hero.className}`}
        style={coverStyle}
      >
        <div className="absolute inset-0" style={{ backgroundColor: "rgba(2,6,23,0.04)" }} />
        <div
          className="absolute inset-x-0 bottom-0 h-20"
          style={{
            background: theme.dark
              ? "linear-gradient(to top, rgba(2,6,23,0.32), transparent)"
              : "linear-gradient(to top, rgba(255,255,255,0.24), transparent)",
          }}
        />
      </div>

      <div
        className={`relative z-10 mx-auto ${heroVariant.logoOffset} max-w-4xl px-3 ${heroVariant.alignClass}`}
      >
        <div className="flex justify-center">
          <LogoMark
            logo={restaurantLogo}
            name={restaurantName}
            theme={theme}
            stories={stories}
            onOpenStory={() => openStoryViewer(0)}
            size={heroVariant.logoSize}
          />
        </div>

        <div
          className={`${heroVariant.panelClass} shadow-[0_4px_20px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/15 backdrop-blur-xl ${theme.card.className}`}
          style={{
            ...theme.card.style,
            backgroundColor:
              theme.header === "dark_hero" ? "rgba(2,6,23,0.86)" : infoSurface,
            borderColor: theme.palette.border,
          }}
        >
          <div className={heroVariant.contentClass}>
            {statusPills}
            <h1
              className={`w-full max-w-full text-balance text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl ${theme.title.className} text-center`}
              style={theme.title.style}
            >
              <span className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1">
                <span className="min-w-0 max-w-full break-words [overflow-wrap:anywhere]">
                  {restaurantName}
                </span>
                {isVerified ? <VerifiedBadge className="translate-y-px self-center" /> : null}
              </span>
            </h1>
            <p
              className={`mx-auto line-clamp-2 max-w-2xl text-xs leading-5 sm:text-sm ${heroVariant.alignClass}`}
              style={theme.muted}
            >
              {description}
            </p>
          </div>

          {theme.showStats ? (
            <div className="mt-2.5">
              <MenuStats
                theme={theme}
                categoriesCount={categoriesCount}
                itemsCount={itemsCount}
                itemCount={itemCount}
                subtotal={subtotal}
                restaurant={restaurant}
              />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function groupItemsByCategory(items, categories) {
  const groups = categories.map((category) => ({
    category,
    items: items.filter((item) => String(item.category_id) === String(category.id)),
  }));

  const uncategorized = items.filter(
    (item) => !categories.some((category) => String(category.id) === String(item.category_id))
  );

  if (uncategorized.length) {
    groups.push({
      category: { id: "uncategorized", name: "More" },
      items: uncategorized,
    });
  }

  return groups.filter((group) => group.items.length > 0);
}

function getContactCards(restaurant, openingHours) {
  return [
    {
      key: "whatsapp",
      icon: "whatsapp",
      title: "WhatsApp",
      text: restaurant?.whatsapp,
      href: normalizeContactUrl(restaurant?.whatsapp, "whatsapp"),
      description: "Message the restaurant directly.",
    },
    {
      key: "phone",
      icon: "phone",
      title: "Phone",
      text: restaurant?.phone,
      href: normalizeContactUrl(restaurant?.phone, "phone"),
      description: "Call for order questions.",
    },
    {
      key: "email",
      icon: "email",
      title: "Email",
      text: restaurant?.email,
      href: normalizeContactUrl(restaurant?.email, "email"),
      description: "Send a note to the team.",
    },
    {
      key: "address",
      icon: "address",
      title: "Address",
      text: restaurant?.address,
      href: normalizeContactUrl(restaurant?.google_maps_link || "", "url"),
      description: "Visit or get directions.",
    },
    {
      key: "hours",
      icon: "hours",
      title: "Opening Hours",
      text: openingHours,
      href: "",
      description: "Current daily service window.",
    },
  ].filter((card) => card.text);
}

function getSocialLinks(restaurant) {
  return [
    {
      key: "instagram",
      icon: "instagram",
      label: "Instagram",
      value: restaurant?.instagram,
      href: normalizeContactUrl(restaurant?.instagram),
    },
    {
      key: "facebook",
      icon: "facebook",
      label: "Facebook",
      value: restaurant?.facebook,
      href: normalizeContactUrl(restaurant?.facebook),
    },
    {
      key: "tiktok",
      icon: "tiktok",
      label: "TikTok",
      value: restaurant?.tiktok,
      href: normalizeContactUrl(restaurant?.tiktok),
    },
    {
      key: "website",
      icon: "website",
      label: "Website",
      value: restaurant?.website,
      href: normalizeContactUrl(restaurant?.website),
    },
  ].filter((link) => link.value && link.href);
}

function MenuItemAddButton({ theme, isOpen, onClick, className = "", label = null }) {
  const addButton = theme?.buttons?.add || theme?.buttons?.primary;
  const resolvedLabel = label || addButton?.label || "Add";
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={!isOpen}
      aria-label="Add to order"
      className={`${addButton?.className || ""} disabled:cursor-not-allowed disabled:opacity-60 ${className}`.trim()}
      style={addButton?.style || {}}
    >
      {resolvedLabel}
    </button>
  );
}

function MenuItemQuantityControl({
  theme,
  isOpen,
  quantity,
  onAdd,
  onIncrease,
  onDecrease,
  className = "",
}) {
  if (quantity <= 0) {
    return <MenuItemAddButton theme={theme} isOpen={isOpen} onClick={onAdd} className={className} />;
  }

  const textColor = getThemeColor(theme, "text");
  const controlSurface = theme?.dark ? `${getThemeColor(theme, "primary")}1f` : `${getThemeColor(theme, "primary")}14`;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl border p-1 shadow-sm ${className}`.trim()}
      style={{
        backgroundColor: controlSurface,
        borderColor: `${getThemeColor(theme, "primary")}40`,
      }}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDecrease();
        }}
        aria-label="Decrease quantity"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-base font-black leading-none transition-all duration-150 active:scale-95"
        style={{
          borderColor: `${getThemeColor(theme, "primary")}48`,
          color: getThemeColor(theme, "primary"),
          backgroundColor: theme.dark ? "rgba(15,23,42,0.4)" : theme.palette.surface,
        }}
      >
        −
      </button>
      <span
        className="min-w-[1.75rem] text-center text-sm font-black"
        style={{ color: textColor }}
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onIncrease();
        }}
        disabled={!isOpen}
        aria-label="Increase quantity"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-black leading-none transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        style={{
          backgroundColor: getThemeColor(theme, "primary"),
          color: theme.dark ? theme.palette.page : getThemeColor(theme, "surface"),
        }}
      >
        +
      </button>
    </div>
  );
}

function CategoryNavigation({ categories, activeCategory, setActiveCategory, theme }) {
  const scrollerRef = useRef(null);
  const chip = theme.category.chipBaseClass;
  const allCategories = [{ id: "all", name: "All" }, ...categories];
  const sticky = false;
  const framed = !["underline_tabs", "compact_tabs", "quick_tabs", "practical_tabs"].includes(theme.categories);
  const navMarginClass = theme.template === "compact" ? "mt-1.5" : "mt-2";

  useEffect(() => {
    const activeButton = scrollerRef.current?.querySelector("[data-active='true']");
    activeButton?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeCategory]);

  if (theme.categories === "underline_tabs") {
    return (
      <div className={`${navMarginClass} border-b`} style={{ borderColor: theme.palette.border }}>
        <div
          ref={scrollerRef}
          className="flex max-h-9 gap-1 overflow-x-auto scroll-smooth py-0 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className={`inline-flex h-8 max-h-8 shrink-0 items-center whitespace-nowrap border-b-2 px-2 text-[11px] font-bold transition-all duration-150 active:scale-95 ${
                  active ? "drop-shadow-sm" : ""
                }`}
                style={{
                  color: active ? theme.primaryColor : theme.palette.muted,
                  borderColor: active ? theme.primaryColor : "transparent",
                  backgroundColor: "transparent",
                }}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (["compact_tabs", "quick_tabs", "practical_tabs"].includes(theme.categories)) {
    const quick = theme.categories === "quick_tabs";
    const practical = theme.categories === "practical_tabs";
    return (
      <div className={`${navMarginClass} border-b pb-1`} style={{ borderColor: theme.palette.border }}>
        <div
          ref={scrollerRef}
          className="flex max-h-9 gap-1 overflow-x-auto scroll-smooth py-0 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className={`inline-flex h-7 max-h-7 shrink-0 items-center whitespace-nowrap rounded-xl border px-2 text-[10px] font-bold transition-all duration-150 active:scale-95 ${
                  active ? "shadow-sm" : ""
                }`}
                style={
                  active
                    ? {
                        backgroundColor: quick ? theme.accentColor : theme.primaryColor,
                        borderColor: quick ? theme.accentColor : theme.primaryColor,
                        color: "#ffffff",
                      }
                    : {
                        backgroundColor: practical ? theme.palette.surface : theme.palette.soft,
                        borderColor: theme.palette.border,
                        color: theme.palette.muted,
                      }
                }
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (theme.categories === "image_cards") {
    return (
      <div className={navMarginClass}>
        <div
          ref={scrollerRef}
          className="flex gap-2 overflow-x-auto scroll-smooth py-0.5 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            const isAllCategory = String(category.id) === "all";
            const categoryImage = normalizeMediaUrl(category?.image || null);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className={`group w-[112px] shrink-0 overflow-hidden rounded-xl border text-left transition-all duration-150 active:scale-95 ${
                  active ? "ring-2 ring-offset-1" : ""
                }`}
                style={
                  active
                    ? {
                        ...theme.category.activeStyle,
                        boxShadow: `0 10px 28px ${theme.primaryColor}20`,
                      }
                    : theme.surface
                }
              >
                <div
                  className="relative h-14 w-full overflow-hidden"
                  style={{
                    background: isAllCategory
                      ? `linear-gradient(135deg, ${getThemeColor(theme, "primary")}30, ${getThemeColor(theme, "accent")}2e)`
                      : `${getThemeColor(theme, "primary")}12`,
                  }}
                >
                  {categoryImage && !isAllCategory ? (
                    <img
                      src={categoryImage}
                      alt={category.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : isAllCategory ? (
                    <div className="flex h-full w-full items-center justify-center">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-sm"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.14)",
                          borderColor: "rgba(255,255,255,0.28)",
                          color: "#ffffff",
                        }}
                      >
                        <Icon name="menu_grid" className="h-5 w-5" />
                      </span>
                    </div>
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-lg font-black"
                      style={{ color: getThemeColor(theme, "muted") }}
                    >
                      {String(category.name || "C").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div
                    className="absolute inset-x-0 bottom-0 h-1/2"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(2,6,23,0.50), rgba(2,6,23,0.02))",
                    }}
                  />
                </div>
                 <div className="truncate px-2.5 py-1.5 text-[11px] font-bold" style={{ color: getThemeColor(theme, "text") }}>
                   {category.name}
                 </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (theme.categories === "editorial_chips") {
    return (
      <div className={`${navMarginClass}`}>
        <div
          ref={scrollerRef}
          className="flex max-h-10 gap-2 overflow-x-auto scroll-smooth py-0.5 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className={`inline-flex h-8 max-h-8 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-[11px] font-semibold tracking-[0.08em] transition-all duration-150 active:scale-95 ${
                  active ? "scale-[1.03]" : ""
                }`}
                style={
                  active
                    ? {
                        backgroundColor: theme.primaryColor,
                        borderColor: theme.primaryColor,
                        color: "#ffffff",
                      }
                    : {
                        backgroundColor: "transparent",
                        borderColor: theme.palette.border,
                        color: theme.palette.muted,
                      }
                }
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (theme.categories === "dark_chips") {
    return (
      <div className={`${navMarginClass}`}>
        <div
          ref={scrollerRef}
          className="flex max-h-10 gap-1.5 overflow-x-auto scroll-smooth py-0.5 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className={`inline-flex h-9 max-h-9 shrink-0 items-center whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition-all duration-150 active:scale-95 ${
                  active ? "scale-[1.03]" : ""
                }`}
                style={
                  active
                    ? {
                        backgroundColor: `${theme.primaryColor}34`,
                        borderColor: `${theme.primaryColor}66`,
                        color: "#ffffff",
                      }
                    : {
                        backgroundColor: "rgba(255,255,255,0.05)",
                        borderColor: theme.palette.border,
                        color: theme.palette.muted,
                      }
                }
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${sticky ? "sticky z-20 max-md:top-[calc(var(--mobile-market-topbar-h,3.5rem)+3.5rem)] md:top-[3.5rem]" : ""} ${navMarginClass} ${
        framed ? `border p-1 shadow-sm backdrop-blur-xl ${theme.card.className}` : ""
      }`}
      style={framed ? theme.card.style : undefined}
    >
      <div
        ref={scrollerRef}
        className="flex max-h-8 gap-1 overflow-x-auto scroll-smooth py-0 [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {allCategories.map((category) => {
          const active = String(activeCategory) === String(category.id);
          return (
            <button
              key={category.id}
              type="button"
              data-active={active ? "true" : "false"}
              onClick={() => setActiveCategory(String(category.id))}
              className={`${chip} border transition-all duration-150 active:scale-95 ${active ? "ring-2 ring-offset-1 shadow-[0_4px_14px_rgba(15,23,42,0.1)]" : ""}`}
              style={
                active
                  ? {
                      ...theme.category.activeStyle,
                      boxShadow: `0 4px 16px ${theme.primaryColor}18`,
                    }
                  : theme.category.inactiveStyle
              }
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ItemImage({ item, className, theme, onPreviewImage }) {
  const image = getItemImage(item);
  const canPreview = Boolean(image) && typeof onPreviewImage === "function";
  return (
    <div
      className={`relative shrink-0 overflow-hidden ${className} ${canPreview ? "cursor-zoom-in" : ""}`}
      style={theme.soft}
      onClick={
        canPreview
          ? (event) => {
              event.stopPropagation();
              onPreviewImage(image, item?.name || "Menu item image");
            }
          : undefined
      }
      role={canPreview ? "button" : undefined}
      aria-label={canPreview ? `Preview ${item?.name || "menu item"} image` : undefined}
      tabIndex={canPreview ? 0 : undefined}
      onKeyDown={
        canPreview
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onPreviewImage(image, item?.name || "Menu item image");
              }
            }
          : undefined
      }
    >
      {image ? (
        <img src={image} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center text-3xl font-black"
          style={{ color: getThemeColor(theme, "muted") }}
        >
          {String(item.name || "M").charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

function GridItemCard({
  item,
  theme,
  isOpen,
  openItemModal,
  restaurant,
  getItemCartState,
  onAddItem,
  onIncreaseItem,
  onDecreaseItem,
  density = "default",
  onPreviewImage,
  className = "",
}) {
  const { quantity = 0 } = getItemCartState(item) || {};
  const compact = density === "story_compact";

  return (
    <MenuItemCard
      item={item}
      theme={theme}
      restaurant={restaurant}
      mode="grid"
      compact={compact}
      isOpen={isOpen}
      quantity={quantity}
      onOpen={() => {
        if (isOpen) openItemModal(item);
      }}
      onAdd={() => onAddItem(item)}
      onIncrease={() => onIncreaseItem(item)}
      onDecrease={() => onDecreaseItem(item)}
      onPreviewImage={onPreviewImage}
      priceColor={getPriceColor(theme, theme.template)}
      className={className}
    />
  );
}

function MadoItemCard({
  item,
  theme,
  isOpen,
  openItemModal,
  restaurant,
  getItemCartState,
  onAddItem,
  onIncreaseItem,
  onDecreaseItem,
  onPreviewImage,
  className = "",
}) {
  const { quantity = 0 } = getItemCartState(item) || {};

  return (
    <MenuItemCard
      item={item}
      theme={theme}
      restaurant={restaurant}
      mode="list"
      compact
      isOpen={isOpen}
      quantity={quantity}
      onOpen={() => {
        if (isOpen) openItemModal(item);
      }}
      onAdd={() => onAddItem(item)}
      onIncrease={() => onIncreaseItem(item)}
      onDecrease={() => onDecreaseItem(item)}
      onPreviewImage={onPreviewImage}
      priceColor={getPriceColor(theme, theme.template)}
      className={className}
    />
  );
}

function RowItem({
  item,
  theme,
  isOpen,
  openItemModal,
  restaurant,
  getItemCartState,
  onAddItem,
  onIncreaseItem,
  onDecreaseItem,
  compact = false,
  onPreviewImage,
  className = "",
}) {
  const { quantity = 0 } = getItemCartState(item) || {};

  return (
    <MenuItemCard
      item={item}
      theme={theme}
      restaurant={restaurant}
      mode="list"
      compact={compact}
      isOpen={isOpen}
      quantity={quantity}
      onOpen={() => {
        if (isOpen) openItemModal(item);
      }}
      onAdd={() => onAddItem(item)}
      onIncrease={() => onIncreaseItem(item)}
      onDecrease={() => onDecreaseItem(item)}
      onPreviewImage={onPreviewImage}
      priceColor={getPriceColor(theme, theme.template)}
      className={className}
    />
  );
}

function ItemDisplay({
  theme,
  items,
  categories,
  activeCategory,
  isOpen,
  openItemModal,
  getItemCartState,
  onAddItem,
  onIncreaseItem,
  onDecreaseItem,
  onPreviewImage,
  openAccordion,
  setOpenAccordion,
  restaurant,
}) {
  const activeItems =
    activeCategory === "all"
      ? items
      : items.filter((item) => String(item.category_id) === String(activeCategory));
  const groups = groupItemsByCategory(activeCategory === "all" ? items : activeItems, categories);

  if (activeItems.length === 0) {
    return (
      <div
        className="mt-6 rounded-2xl border border-dashed px-6 py-10 text-center shadow-sm"
        style={theme.surface}
      >
        <h3 className="text-lg font-black" style={{ color: getThemeColor(theme, "text") }}>
          No items found
        </h3>
        <p className="mt-2 text-sm" style={{ color: getThemeColor(theme, "muted") }}>
          Try another category or come back later for updated menu items.
        </p>
      </div>
    );
  }

  if (theme.items === "grid_cards") {
    return (
      <section className={`mb-4 mt-3 ${theme.grid}`}>
        {activeItems.map((item) => (
          <GridItemCard
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
          />
        ))}
      </section>
    );
  }

  if (theme.items === "visual_cards") {
    return (
      <section className="mb-4 mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {activeItems.map((item) => (
          <GridItemCard
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
            className="rounded-2xl border-2"
          />
        ))}
      </section>
    );
  }

  if (theme.items === "promo_cards") {
    return (
      <section className="mb-4 mt-3 space-y-2.5">
        {activeItems.map((item) => (
          <RowItem
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
            className="border-2 sm:min-h-[94px]"
          />
        ))}
      </section>
    );
  }

  if (theme.items === "dark_grid") {
    return (
      <section className="mb-4 mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {activeItems.map((item) => (
          <GridItemCard
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
            density="story_compact"
          />
        ))}
      </section>
    );
  }

  if (theme.items === "minimal_rows") {
    return (
      <section className="mb-4 mt-3 space-y-2">
        {activeItems.map((item) => (
          <RowItem
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
          />
        ))}
      </section>
    );
  }

  if (theme.items === "compact_rows") {
    return (
      <section className="mb-4 mt-2.5 space-y-1.5">
        {activeItems.map((item) => (
          <RowItem
            key={item.id}
            item={item}
            theme={theme}
            isOpen={isOpen}
            openItemModal={openItemModal}
            restaurant={restaurant}
            compact
            getItemCartState={getItemCartState}
            onAddItem={onAddItem}
            onIncreaseItem={onIncreaseItem}
            onDecreaseItem={onDecreaseItem}
            onPreviewImage={onPreviewImage}
          />
        ))}
      </section>
    );
  }

  if (theme.items === "mado_market_list") {
    return (
      <section className="mb-4 mt-3 space-y-3">
        {groups.map((group) => (
          <div key={group.category.id}>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p
                  className="text-[11px] font-black uppercase tracking-[0.18em]"
                  style={{ color: getThemeColor(theme, "muted") }}
                >
                  Section
                </p>
                <h2 className="text-xl font-black" style={{ color: getThemeColor(theme, "text") }}>
                  {group.category.name}
                </h2>
              </div>
              <span
                className="rounded-full px-3 py-1 text-xs font-black"
                style={{
                  backgroundColor: `${getThemeColor(theme, "muted")}20`,
                  color: getThemeColor(theme, "muted"),
                }}
              >
                {group.items.length}
              </span>
            </div>
            <div className="space-y-2">
              {group.items.map((item) => (
                <MadoItemCard
                  key={item.id}
                  item={item}
                  theme={theme}
                  isOpen={isOpen}
                  openItemModal={openItemModal}
                  restaurant={restaurant}
                  getItemCartState={getItemCartState}
                  onAddItem={onAddItem}
                  onIncreaseItem={onIncreaseItem}
                  onDecreaseItem={onDecreaseItem}
                  onPreviewImage={onPreviewImage}
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (theme.items === "grouped_sections") {
    return (
      <section className="mb-4 mt-3 space-y-5">
        {groups.map((group) => (
          <div key={group.category.id}>
            <div className="mb-4 flex items-end justify-between gap-4 border-b pb-3" style={{ borderColor: theme.palette.border }}>
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: getThemeColor(theme, "muted") }}
                >
                  Category
                </p>
                <h2 className="text-2xl font-black" style={theme.title.style}>
                  {group.category.name}
                </h2>
              </div>
              <span className="text-sm font-bold" style={theme.muted}>
                {group.items.length} items
              </span>
            </div>
            <div className="space-y-2">
              {group.items.map((item) => (
                <RowItem
                  key={item.id}
                  item={item}
                  theme={theme}
                  isOpen={isOpen}
                  openItemModal={openItemModal}
                  restaurant={restaurant}
                  getItemCartState={getItemCartState}
                  onAddItem={onAddItem}
                  onIncreaseItem={onIncreaseItem}
                  onDecreaseItem={onDecreaseItem}
                  onPreviewImage={onPreviewImage}
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (theme.items === "accordion") {
    return (
      <section className="mb-4 mt-3 space-y-3">
        {groups.map((group, index) => {
          const open = openAccordion === String(group.category.id) || (!openAccordion && index === 0);
          return (
            <div key={group.category.id} className={`border ${theme.card.className}`} style={theme.card.style}>
              <button
                type="button"
                onClick={() => setOpenAccordion(open ? "" : String(group.category.id))}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-all duration-150 active:scale-95"
              >
                <span className="text-xl font-black" style={theme.title.style}>
                  {group.category.name}
                </span>
                <span className="text-sm font-bold" style={theme.muted}>
                  {open ? "Close" : `${group.items.length} items`}
                </span>
              </button>
              {open ? (
                <div className="space-y-2.5 border-t p-3" style={{ borderColor: theme.palette.border }}>
                  {group.items.map((item) => (
                    <RowItem
                      key={item.id}
                      item={item}
                      theme={theme}
                      isOpen={isOpen}
                      openItemModal={openItemModal}
                      restaurant={restaurant}
                      compact
                      getItemCartState={getItemCartState}
                      onAddItem={onAddItem}
                      onIncreaseItem={onIncreaseItem}
                      onDecreaseItem={onDecreaseItem}
                      onPreviewImage={onPreviewImage}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </section>
    );
  }

  if (theme.items === "horizontal_sections") {
    return (
      <section className="mb-4 mt-3 space-y-3.5">
        {groups.map((group) => (
          <div key={group.category.id}>
            <h2 className="mb-3 text-xl font-black" style={theme.title.style}>
              {group.category.name}
            </h2>
            <div
              className="flex gap-2.5 overflow-x-auto scroll-smooth pb-1.5 [&::-webkit-scrollbar]:hidden"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {group.items.map((item) => (
                <div key={item.id} className="w-[170px] shrink-0">
                  <GridItemCard
                    item={item}
                    theme={theme}
                    isOpen={isOpen}
                    openItemModal={openItemModal}
                    restaurant={restaurant}
                    getItemCartState={getItemCartState}
                    onAddItem={onAddItem}
                    onIncreaseItem={onIncreaseItem}
                    onDecreaseItem={onDecreaseItem}
                    onPreviewImage={onPreviewImage}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (theme.items === "story_sections") {
    return (
      <section className="mb-4 mt-3 space-y-5">
        {groups.map((group) => (
          <div key={group.category.id} className="space-y-4">
            <div className="flex items-end justify-between gap-3 border-b pb-2" style={{ borderColor: theme.palette.border }}>
              <h2 className="text-2xl font-black" style={theme.title.style}>
                {group.category.name}
              </h2>
              <span className="text-xs font-bold uppercase tracking-[0.16em]" style={theme.muted}>
                {group.items.length} items
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <GridItemCard
                  key={item.id}
                  item={item}
                  theme={theme}
                  isOpen={isOpen}
                  openItemModal={openItemModal}
                  restaurant={restaurant}
                  getItemCartState={getItemCartState}
                  onAddItem={onAddItem}
                  onIncreaseItem={onIncreaseItem}
                  onDecreaseItem={onDecreaseItem}
                  density="story_compact"
                  onPreviewImage={onPreviewImage}
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className={`mb-4 mt-3 ${theme.grid}`}>
      {activeItems.map((item) => (
        <GridItemCard
          key={item.id}
          item={item}
          theme={theme}
          isOpen={isOpen}
          openItemModal={openItemModal}
          restaurant={restaurant}
          getItemCartState={getItemCartState}
          onAddItem={onAddItem}
          onIncreaseItem={onIncreaseItem}
          onDecreaseItem={onDecreaseItem}
          onPreviewImage={onPreviewImage}
        />
      ))}
    </section>
  );
}

function ContactFooter({ restaurantName, contactCards, socialLinks, theme }) {
  if (!contactCards.length && !socialLinks.length) return null;
  const compactFooter = ["compact", "minimal", "mado", "fast_food"].includes(theme.template);
  const footerPadding = compactFooter ? "p-3 sm:p-3.5" : "p-3.5 sm:p-4";

  return (
    <footer
      className={`mt-6 overflow-hidden border ${footerPadding} shadow-[0_14px_36px_rgba(15,23,42,0.07)] backdrop-blur-xl ${theme.card.className}`}
      style={{
        ...theme.footer.style,
        backgroundColor: theme.footerMode === "dark_panel" ? "rgba(15,23,42,0.72)" : theme.palette.elevated,
        borderColor: theme.palette.border,
      }}
    >
      <div className={compactFooter ? "space-y-2.5" : "space-y-3"}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p
              className="text-[10px] font-bold uppercase tracking-[0.2em]"
              style={{ color: getThemeColor(theme, "muted") }}
            >
              Guest Support
            </p>
            <h2 className="mt-1 text-base font-black tracking-tight sm:text-lg" style={theme.footer.textStyle}>
              Contact & Hours
            </h2>
            <p className="mt-1 text-xs leading-5" style={theme.footer.mutedStyle}>
              Official channels for {restaurantName}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {contactCards.map((card) => {
            const content = (
              <>
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border backdrop-blur"
                  style={{
                    backgroundColor: theme.footerMode === "dark_panel" ? "rgba(255,255,255,0.08)" : `${theme.primaryColor}12`,
                    borderColor: theme.footerMode === "dark_panel" ? "rgba(255,255,255,0.10)" : `${theme.primaryColor}20`,
                    color: theme.footerMode === "dark_panel" ? "#ffffff" : theme.primaryColor,
                  }}
                >
                  <Icon name={card.icon} className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black" style={theme.footer.textStyle}>
                    {card.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold" style={theme.footer.mutedStyle}>
                    {card.text}
                  </p>
                  <p className="mt-0.5 text-[11px]" style={theme.footer.mutedStyle}>
                    {card.description}
                  </p>
                </div>
              </>
            );

            const className = "flex min-w-0 items-center gap-2.5 rounded-xl border bg-white/95 p-2 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-95";

            if (card.href) {
              return (
                <a
                  key={card.key}
                  href={card.href}
                  target={["whatsapp", "address"].includes(card.key) ? "_blank" : undefined}
                  rel={["whatsapp", "address"].includes(card.key) ? "noreferrer" : undefined}
                  className={className}
                  style={{
                    borderColor: theme.palette.border,
                    color: theme.palette.text,
                  }}
                >
                  {content}
                </a>
              );
            }

            return (
              <div
                key={card.key}
                className={className}
                style={{
                  borderColor: theme.palette.border,
                  color: theme.palette.text,
                }}
              >
                {content}
              </div>
            );
          })}
        </div>

        {socialLinks.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 border-t pt-2.5" style={{ borderColor: theme.palette.border }}>
            {socialLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1.5 text-[11px] font-bold transition-all duration-150 hover:-translate-y-0.5 active:scale-95"
                style={{
                  borderColor: theme.palette.border,
                  color: theme.primaryColor,
                }}
              >
                <Icon name={link.icon} className="h-3.5 w-3.5" />
                {link.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </footer>
  );
}

export default function PublicMenuPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isShareView = useMemo(
    () => new URLSearchParams(location.search).get("view") === "share",
    [location.search]
  );
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);
  const { isCustomer, savedAddresses } = useCustomerCheckoutContext();
  const { deliveryLocation } = useDeliveryLocation();
  const deliveryTopbarCopy = useMemo(
    () => getDeliveryLocationTopbarCopy(deliveryLocation),
    [deliveryLocation]
  );
  const { cart, addToCart, increaseQuantity, decreaseQuantity, itemCount, subtotal } = useCart();

  const [restaurant, setRestaurant] = useState(null);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemGroups, setItemGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [itemModalError, setItemModalError] = useState("");
  const [stories, setStories] = useState([]);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState(0);
  const [openAccordion, setOpenAccordion] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [scheduleNow, setScheduleNow] = useState(() => Date.now());
  const [selectedImage, setSelectedImage] = useState(null);
  const [platformSettings, setPlatformSettings] = useState(null);
  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError("");

        const [menuRes, storiesRes, platformSettingsRes] = await Promise.all([
          api.get(`/public/menu/${slug}`, { params: { surface: "menu" } }),
          api.get(`/public/stories/${slug}`).catch(() => ({ data: { stories: [] } })),
          getPublicPlatformSettings().catch(() => null),
        ]);

        setRestaurant(menuRes?.data?.restaurant || null);

        // For hybrid mode, /menu is the restaurant menu — show only food items.
        // Retail (store) products belong on /shop/:slug instead.
        // The filter is a no-op for pure restaurant mode (all items are food).
        const rawMenuItems = Array.isArray(menuRes?.data?.items) ? menuRes.data.items : [];
        const detectedMode = normalizeBusinessMode(menuRes?.data?.restaurant?.business_mode);
        const menuItems = detectedMode === BUSINESS_MODES.HYBRID
          ? rawMenuItems.filter((item) => (item?.item_kind ?? "food") === "food")
          : rawMenuItems;
        const rawCategories = Array.isArray(menuRes?.data?.categories) ? menuRes.data.categories : [];
        const usedCategoryIds = new Set(
          menuItems
            .map((item) => String(item?.category_id ?? ""))
            .filter(Boolean)
        );
        const menuCategories = detectedMode === BUSINESS_MODES.HYBRID
          ? rawCategories.filter((category) => usedCategoryIds.has(String(category?.id ?? "")))
          : rawCategories;
        setCategories(menuCategories);
        setItems(menuItems);
        setStories(Array.isArray(storiesRes?.data?.stories) ? storiesRes.data.stories : []);
        setPlatformSettings(platformSettingsRes || null);
      } catch (err) {
        console.error("Failed to load public menu:", err);
        setError(err?.response?.data?.message || err?.message || "Failed to load menu.");
        setRestaurant(null);
        setCategories([]);
        setItems([]);
        setStories([]);
        setPlatformSettings(null);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [slug]);

  // Business Mode guard. Grocery- or store-only should use the shop
  // storefront. Hybrid keeps the menu. Runs only when data is loaded.
  // product note: `hybrid` also keeps /menu and /shop as separate valid entry
  // points—do not auto-merge routes here without an explicit product decision.
  useEffect(() => {
    if (!slug) return;
    if (!restaurant) return;

    const mode = normalizeBusinessMode(restaurant.business_mode);
    if (mode === BUSINESS_MODES.GROCERY || mode === BUSINESS_MODES.STORE) {
      navigate(`/shop/${slug}`, { replace: true });
    }
  }, [slug, restaurant, navigate]);

  useEffect(() => {
    if (menuSearch.trim()) {
      setActiveCategory("all");
    }
  }, [menuSearch]);

  useEffect(() => {
    if (!showStoryViewer || !stories.length) return;

    setStoryProgress(0);

    const duration = 5000;
    const intervalMs = 100;
    const step = 100 / (duration / intervalMs);

    const interval = window.setInterval(() => {
      setStoryProgress((prev) => {
        const next = prev + step;

        if (next >= 100) {
          window.clearInterval(interval);

          if (activeStoryIndex >= stories.length - 1) {
            setShowStoryViewer(false);
            return 100;
          }

          setActiveStoryIndex((current) => current + 1);
          return 100;
        }

        return next;
      });
    }, intervalMs);

    return () => {
      window.clearInterval(interval);
    };
  }, [showStoryViewer, activeStoryIndex, stories.length]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setScheduleNow(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const theme = useMemo(() => getMenuTheme(restaurant || {}), [restaurant]);
  const mapPickerPolicy = useMemo(
    () =>
      resolveMapPickerPolicy({
        restaurant,
        platformSettings,
      }),
    [restaurant, platformSettings]
  );

  const restaurantName = restaurant?.name || "Restaurant";
  // Hybrid detection — true only when the restaurant runs both a food menu
  // and a grocery/store shop. Drives HybridModeTabs visibility.
  const isHybrid = normalizeBusinessMode(restaurant?.business_mode) === BUSINESS_MODES.HYBRID;
  const restaurantDescription = restaurant?.description || "Welcome to our menu";
  const coverImage = getRestaurantCoverUrl(restaurant);
  const restaurantLogo = getRestaurantLogo(restaurant);
  const isVerified = Boolean(restaurant?.is_verified) || Boolean(restaurant?.verified);
  const isOpen = useMemo(
    () => getEffectiveRestaurantOpenState(restaurant || {}, new Date(scheduleNow)),
    [restaurant, scheduleNow]
  );

  const menuSearchPlaceholder = useMemo(
    () => getPublicStorefrontSearchPlaceholder(restaurant?.business_mode),
    [restaurant]
  );

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const name = String(item?.name || "").toLowerCase();
      const desc = String(item?.description || "").toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [items, menuSearch]);

  const activeStory = stories[activeStoryIndex] || null;
  const openingHours =
    restaurant?.opening_time && restaurant?.closing_time
      ? `${formatScheduleTime(restaurant.opening_time)} - ${formatScheduleTime(restaurant.closing_time)}`
      : "";
  const contactCards = useMemo(() => getContactCards(restaurant || {}, openingHours), [restaurant, openingHours]);
  const socialLinks = useMemo(() => getSocialLinks(restaurant || {}), [restaurant]);

  function getItemCartDetails(item) {
    return getCartStateForItem(cart, item);
  }

  function itemNeedsSelection(item, cartState) {
    const explicitOptionFields =
      Boolean(item?.has_modifiers) ||
      Boolean(item?.has_options) ||
      Boolean(item?.requires_modifiers) ||
      Number(item?.option_groups_count || 0) > 0 ||
      Number(item?.modifier_groups_count || 0) > 0;

    return explicitOptionFields || Boolean(cartState?.hasConfiguredLines);
  }

  function handleAddItem(item) {
    if (!isOpen) {
      setError("This business is closed. Ordering is unavailable right now.");
      return;
    }

    openItemModal(item);
  }

  function handleIncreaseItem(item) {
    if (!isOpen) {
      setError("This business is closed. Ordering is unavailable right now.");
      return;
    }

    const cartState = getItemCartDetails(item);
    if (itemNeedsSelection(item, cartState)) {
      openItemModal(item);
      return;
    }

    if (cartState.quantity > 0 && cartState.primaryLineId != null) {
      increaseQuantity(cartState.primaryLineId);
      return;
    }

    openItemModal(item);
  }

  function handleDecreaseItem(item) {
    const cartState = getItemCartDetails(item);
    if (!cartState.quantity || cartState.primaryLineId == null) return;
    decreaseQuantity(cartState.primaryLineId);
  }

  async function openItemModal(item) {
    if (!isOpen) {
      setError("This business is closed. Ordering is unavailable right now.");
      return;
    }

    setItemModalError("");
    setSelectedItem(item);
    setSelectedOptions({});
    setItemGroups([]);
    setLoadingGroups(true);

    try {
      const res = await api.get(`/public/items/${item.id}/option-groups`, {
        params: { restaurant_slug: slug },
      });
      setItemGroups(normalizeItemGroupsResponse(res.data));
    } catch (err) {
      console.error("Failed to load item option groups:", err);
      setItemGroups([]);
    } finally {
      setLoadingGroups(false);
    }
  }

  function closeItemModal() {
    setSelectedItem(null);
    setItemGroups([]);
    setSelectedOptions({});
    setLoadingGroups(false);
    setItemModalError("");
  }

  function openStoryViewer(index = 0) {
    if (!stories.length) return;
    setActiveStoryIndex(index);
    setStoryProgress(0);
    setShowStoryViewer(true);
  }

  function closeStoryViewer() {
    setShowStoryViewer(false);
    setStoryProgress(0);
  }

  function openImagePreview(image, alt = "Menu item image") {
    if (!image) return;
    setSelectedImage({ src: image, alt });
  }

  function closeImagePreview() {
    setSelectedImage(null);
  }

  function goToPrevStory() {
    setActiveStoryIndex((prev) => {
      if (!stories.length) return 0;
      return prev === 0 ? stories.length - 1 : prev - 1;
    });
    setStoryProgress(0);
  }

  function goToNextStory() {
    setActiveStoryIndex((prev) => {
      if (!stories.length) return 0;
      return prev === stories.length - 1 ? 0 : prev + 1;
    });
    setStoryProgress(0);
  }

  function toggleOption(group, option) {
    const groupKey = String(group.id);
    const maxSelect = Number(group.max_select || 1);

    setSelectedOptions((prev) => {
      const current = Array.isArray(prev[groupKey]) ? prev[groupKey] : [];
      const exists = current.some((o) => Number(o.id) === Number(option.id));

      if (maxSelect <= 1) {
        return { ...prev, [groupKey]: exists ? [] : [option] };
      }

      if (exists) {
        return {
          ...prev,
          [groupKey]: current.filter((o) => Number(o.id) !== Number(option.id)),
        };
      }

      if (current.length >= maxSelect) {
        return prev;
      }

      return { ...prev, [groupKey]: [...current, option] };
    });
    if (itemModalError) {
      setItemModalError("");
    }
  }

  function isOptionSelected(groupId, optionId) {
    const selected = selectedOptions[String(groupId)] || [];
    return selected.some((option) => Number(option.id) === Number(optionId));
  }

  function getSelectedOptionLines() {
    return itemGroups
      .flatMap((group) =>
        (selectedOptions[String(group.id)] || []).map((option) => ({
          option,
          group,
        }))
      )
      .map(({ option, group }) => ({
        id: option.id,
        name: option.name,
        price: Number(option.price || 0),
        group_id: group.id,
        group_name: group.name,
        option_group_id: group.id,
        option_group_name: group.name,
      }));
  }

  function getSelectedOptionsTotal() {
    return getSelectedOptionLines().reduce((sum, option) => sum + Number(option.price || 0), 0);
  }

  function validateRequiredGroups() {
    for (const group of itemGroups) {
      const required = Boolean(group.is_required);
      const minSelect = Number(group.min_select || 0);
      const chosen = selectedOptions[String(group.id)] || [];

      if (required && chosen.length < Math.max(minSelect, 1)) return false;
      if (!required && minSelect > 0 && chosen.length < minSelect) return false;
    }

    return true;
  }

  function addConfiguredItemToCart() {
    if (!selectedItem) return;

    if (!isOpen) {
      setItemModalError("This business is closed. Ordering is unavailable right now.");
      return;
    }

    if (itemGroups.length > 0 && !validateRequiredGroups()) {
      setItemModalError("Please complete the required selections first.");
      return;
    }

    const chosenOptions = getSelectedOptionLines();
    const optionsTotal = getSelectedOptionsTotal();
    const finalPrice = Number(selectedItem.price || 0) + optionsTotal;
    const suffix = chosenOptions.length > 0 ? ` (${chosenOptions.map((option) => option.name).join(", ")})` : "";

    addToCart({
      id: chosenOptions.length > 0 ? `${selectedItem.id}-${chosenOptions.map((o) => o.id).join("-")}` : selectedItem.id,
      item_name: selectedItem.name,
      name: `${selectedItem.name}${suffix}`,
      price: finalPrice,
      quantity: 1,
      base_price: Number(selectedItem.price || 0),
      selected_options: chosenOptions,
      restaurant_slug: slug,
      base_currency: getPrimaryCurrencyCode(restaurant),
    });

    closeItemModal();
  }

  const modalTotal = useMemo(() => {
    if (!selectedItem) return 0;
    return Number(selectedItem.price || 0) + getSelectedOptionsTotal();
  }, [selectedItem, selectedOptions]);

  if (loading) {
    return (
      <CustomerMobileShell
        showTopBar={!isShareView}
        showBottomNav={!isShareView}
        showPwaInstall={!isShareView}
        truthfulLocationLabel
        discoverLocationPrefix={deliveryTopbarCopy.prefix}
        discoverLocationEmphasis={deliveryTopbarCopy.emphasis}
        onLocationPress={() => setDeliverySheetOpen(true)}
        topBarProps={{ locationOnly: true }}
      >
        <div className="min-h-screen px-4 py-8" style={theme.container.style}>
          <div className="mx-auto max-w-7xl animate-pulse space-y-5">
            <div className="h-16 rounded-2xl" style={theme.surface} />
            <div className="h-56 rounded-2xl" style={theme.surface} />
            <div className="h-16 rounded-2xl" style={theme.surface} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="h-80 rounded-2xl" style={theme.surface} />
              <div className="h-80 rounded-2xl" style={theme.surface} />
              <div className="h-80 rounded-2xl" style={theme.surface} />
            </div>
          </div>
        </div>
      </CustomerMobileShell>
    );
  }

  const isNewLayout = NEW_LAYOUT_TEMPLATES.includes(theme.template);

  const layoutProps = {
    theme,
    restaurant,
    restaurantName,
    restaurantDescription,
    coverImage,
    restaurantLogo,
    isOpen,
    isVerified,
    stories,
    onOpenStoryViewer: openStoryViewer,
    categories,
    filteredMenuItems,
    activeCategory,
    onCategoryChange: setActiveCategory,
    openAccordion,
    setOpenAccordion,
    isShareView,
    itemCount,
    subtotal,
    getItemCartState: getItemCartDetails,
    onOpenItemModal: openItemModal,
    onAddItem: handleAddItem,
    onIncreaseItem: handleIncreaseItem,
    onDecreaseItem: handleDecreaseItem,
    onPreviewImage: openImagePreview,
    contactCards,
    socialLinks,
  };

  return (
    <>
      <CustomerMobileShell
        showTopBar={!isShareView}
        showBottomNav={!isShareView}
        showPwaInstall={!isShareView}
        truthfulLocationLabel
        discoverLocationPrefix={deliveryTopbarCopy.prefix}
        discoverLocationEmphasis={deliveryTopbarCopy.emphasis}
        onLocationPress={() => setDeliverySheetOpen(true)}
        topBarProps={{ locationOnly: true }}
      >
      {isNewLayout ? (
        <div className={theme.container.className} style={theme.container.style}>
          {isShareView ? (
            <ShareViewHeader
              restaurantName={restaurantName}
              coverImageUrl={coverImage}
              logoUrl={restaurantLogo}
              searchValue={menuSearch}
              onSearchChange={setMenuSearch}
              searchPlaceholder={menuSearchPlaceholder}
            />
          ) : (
            <PublicTopBar
              backTo="/discover"
              searchPlaceholder={menuSearchPlaceholder}
              searchValue={menuSearch}
              onSearchChange={setMenuSearch}
              cartItemCount={itemCount}
              onOpenCart={() => navigate("/cart")}
              hideCartOnMobile
              shareButton={
                <ShareModeButton title="Share this menu" matchCartButton />
              }
            />
          )}
          {/* Hybrid tab switcher — only for hybrid mode, not in share/embed view */}
          {!isShareView && isHybrid ? (
            <HybridModeTabs slug={slug} activeTab="menu" />
          ) : null}
          {error ? (
            <div
              className="mx-auto max-w-7xl px-3 pt-3 sm:px-4"
            >
              <div
                className="rounded-2xl border px-4 py-3 text-sm font-semibold"
                style={{
                  backgroundColor: `${getThemeColor(theme, "accent")}14`,
                  borderColor: `${getThemeColor(theme, "accent")}44`,
                  color: getThemeColor(theme, "accent"),
                }}
              >
                {error}
              </div>
            </div>
          ) : null}
          <MenuLayoutRenderer template={theme.template} {...layoutProps} />
        </div>
      ) : (
      <div
        className={`min-h-screen ${isShareView ? "pb-6" : "pb-10"} ${theme.container.className} ${
          cart.length > 0
            ? isShareView
              ? "max-md:pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))]"
              : "max-md:pb-[calc(9rem+env(safe-area-inset-bottom,0px))]"
            : ""
        }`.trim()}
        style={theme.container.style}
      >
        {isShareView ? (
          <ShareViewHeader
            restaurantName={restaurantName}
            coverImageUrl={coverImage}
            logoUrl={restaurantLogo}
            searchValue={menuSearch}
            onSearchChange={setMenuSearch}
            searchPlaceholder={menuSearchPlaceholder}
          />
        ) : (
          <PublicTopBar
            backTo="/discover"
            searchPlaceholder={menuSearchPlaceholder}
            searchValue={menuSearch}
            onSearchChange={setMenuSearch}
            cartItemCount={itemCount}
            onOpenCart={() => navigate("/cart")}
            hideCartOnMobile
            shareButton={
              <ShareModeButton title="Share this menu" matchCartButton />
            }
          />
        )}

        {/* Hybrid tab switcher — only for hybrid mode, not in share/embed view */}
        {!isShareView && isHybrid ? (
          <HybridModeTabs slug={slug} activeTab="menu" />
        ) : null}

        <main
          className={`mx-auto ${theme.shell} ${isShareView ? "px-3 sm:px-4" : "px-3 sm:px-4"} ${theme.container.className}`}
        >
          {error ? (
            <div
              className="mb-5 rounded-2xl border px-4 py-3 text-sm font-semibold"
              style={{
                backgroundColor: `${getThemeColor(theme, "accent")}14`,
                borderColor: `${getThemeColor(theme, "accent")}44`,
                color: getThemeColor(theme, "accent"),
              }}
            >
              {error}
            </div>
          ) : null}

          {!isShareView ? (
            <Hero
              theme={theme}
              restaurantName={restaurantName}
              restaurantDescription={restaurantDescription}
              coverImage={coverImage}
              restaurantLogo={restaurantLogo}
              isOpen={isOpen}
              isVerified={isVerified}
              stories={stories}
              openStoryViewer={openStoryViewer}
              categoriesCount={categories.length}
              itemsCount={items.length}
              itemCount={itemCount}
              subtotal={subtotal}
              restaurant={restaurant}
            />
          ) : null}

          <div id="osdoo-start-order">
            <CategoryNavigation
              categories={categories}
              activeCategory={activeCategory}
              setActiveCategory={setActiveCategory}
              theme={theme}
            />

            <ItemDisplay
              theme={theme}
              items={filteredMenuItems}
              categories={categories}
              activeCategory={activeCategory}
              isOpen={isOpen}
              openItemModal={openItemModal}
              getItemCartState={getItemCartDetails}
              onAddItem={handleAddItem}
              onIncreaseItem={handleIncreaseItem}
              onDecreaseItem={handleDecreaseItem}
              onPreviewImage={openImagePreview}
              openAccordion={openAccordion}
              setOpenAccordion={setOpenAccordion}
              restaurant={restaurant}
            />
          </div>

          <ContactFooter
            restaurantName={restaurantName}
            contactCards={contactCards}
            socialLinks={socialLinks}
            theme={theme}
          />
        </main>

        {cart.length > 0 && (
          <div
            className="pointer-events-none fixed inset-x-0 z-[40] max-md:px-3 max-md:pb-1.5 md:hidden"
            style={{
              bottom: isShareView
                ? "calc(0.5rem + env(safe-area-inset-bottom, 0px))"
                : "calc(5.25rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            <Link
              to="/cart"
              className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-slate-900 shadow-[0_4px_20px_rgba(15,23,42,0.08)] transition active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold leading-tight text-slate-500 sm:text-xs">
                  {itemCount} item
                  {itemCount !== 1 ? "s" : ""}
                </p>
                <p className="text-sm font-black tabular-nums text-slate-900 sm:text-base">
                  {primaryMoney(subtotal, restaurant)}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-[10px] font-extrabold text-white sm:text-xs">
                View cart
              </span>
            </Link>
          </div>
        )}
      </div>
      )}

      </CustomerMobileShell>
      <DeliveryLocationSheet
        isOpen={deliverySheetOpen}
        onClose={() => setDeliverySheetOpen(false)}
        savedAddresses={isCustomer ? savedAddresses : []}
        requireReceiverPhone={!isCustomer}
        mapPickerEnabled={mapPickerPolicy.enabled}
        googleMapsApiKey={mapPickerPolicy.apiKey}
        mapConfigured={mapPickerPolicy.configured}
        mapFallbackCenter={
          Number.isFinite(Number(restaurant?.store_lat)) &&
          Number.isFinite(Number(restaurant?.store_lng))
            ? {
                lat: Number(restaurant.store_lat),
                lng: Number(restaurant.store_lng),
              }
            : null
        }
      />

      <MenuImageLightbox
        isOpen={Boolean(selectedImage?.src)}
        image={selectedImage?.src}
        alt={selectedImage?.alt}
        onClose={closeImagePreview}
      />

      {showStoryViewer && activeStory && (
        <div className="fixed inset-0 z-[120] bg-slate-900/95 p-3 sm:p-6">
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-[0_24px_80px_rgba(15,23,42,0.45)]">
            <div className="border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="mb-3 flex gap-2">
                {stories.map((story, index) => (
                  <div
                    key={story.id || index}
                    className="h-1.5 flex-1 overflow-hidden rounded-full"
                    style={{ backgroundColor: `${getThemeColor("surface", theme)}33` }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        backgroundColor: getThemeColor("surface", theme),
                        width: index < activeStoryIndex ? "100%" : index === activeStoryIndex ? `${storyProgress}%` : "0%",
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-[18px] bg-gradient-to-tr from-pink-500 to-orange-400 p-[2px]">
                    <div className="rounded-[16px] bg-slate-950 p-[2px]">
                      {normalizeMediaUrl(activeStory.image) ? (
                        <img
                          src={normalizeMediaUrl(activeStory.image)}
                          alt={activeStory.caption || restaurantName}
                          className="h-10 w-10 rounded-[14px] object-cover"
                        />
                      ) : (
                        <RestaurantInitial name={restaurantName} className="h-10 w-10" theme={theme} />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-white">{restaurantName}</p>
                    <p className="truncate text-xs text-white/60">
                      Story {activeStoryIndex + 1} of {stories.length}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeStoryViewer}
                  aria-label="Close story viewer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 text-sm font-bold text-white transition"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  ×
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
                {normalizeMediaUrl(activeStory.image) ? (
                  <img
                    src={normalizeMediaUrl(activeStory.image)}
                    alt={activeStory.caption || restaurantName}
                    className="h-full w-full bg-black object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 px-8 text-center">
                    <RestaurantInitial name={restaurantName} theme={theme} />
                    <h3 className="mt-5 text-2xl font-black text-white">{restaurantName}</h3>
                    <p className="mt-3 max-w-lg text-sm leading-7 text-white/70 sm:text-base">
                      {activeStory.caption || "Our story"}
                    </p>
                  </div>
                )}

                {stories.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={goToPrevStory}
                      className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/35 text-xl font-black text-white backdrop-blur transition hover:bg-black/55"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={goToNextStory}
                      className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/35 text-xl font-black text-white backdrop-blur transition hover:bg-black/55"
                    >
                      Next
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/55 p-3 sm:items-center">
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl border shadow-[0_24px_80px_rgba(15,23,42,0.20)]"
            style={theme.surface}
          >
            <div className="flex items-center justify-between border-b px-5 py-4 sm:px-6" style={{ borderColor: theme.palette.border }}>
              <div className="min-w-0">
                <h3 className="truncate text-xl font-black" style={{ color: getThemeColor(theme, "text") }}>{selectedItem.name}</h3>
                <p className="mt-1 text-sm" style={{ color: getThemeColor(theme, "muted") }}>
                  Base price: {primaryMoney(selectedItem.price, restaurant)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeItemModal}
                aria-label="Close item options"
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border text-sm font-bold shadow-sm"
                style={theme.surface}
              >
                ×
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
              {loadingGroups ? (
                <div className="space-y-3">
                  <div
                    className="h-24 animate-pulse rounded-2xl"
                    style={{ backgroundColor: `${getThemeColor(theme, "muted")}20` }}
                  />
                  <div
                    className="h-24 animate-pulse rounded-2xl"
                    style={{ backgroundColor: `${getThemeColor(theme, "muted")}20` }}
                  />
                </div>
              ) : itemGroups.length === 0 ? (
                <div
                  className="rounded-2xl border border-dashed px-5 py-10 text-center"
                  style={theme.surface}
                >
                  <h4 className="text-lg font-black" style={{ color: getThemeColor(theme, "text") }}>No extra options</h4>
                  <p className="mt-2 text-sm" style={{ color: getThemeColor(theme, "muted") }}>
                    This item can be added directly to the cart.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {itemGroups.map((group) => {
                    const selectedCount = selectedOptions[String(group.id)]?.length || 0;

                    return (
                      <div key={group.id} className="rounded-2xl border p-4" style={theme.surface}>
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-black" style={{ color: getThemeColor(theme, "text") }}>{group.name}</h4>
                          <span
                            className="inline-flex rounded-full px-3 py-1 text-xs font-bold"
                            style={{
                              backgroundColor: `${getThemeColor(theme, "accent")}16`,
                              color: getThemeColor(theme, "accent"),
                            }}
                          >
                            {group.is_required ? "Required" : "Optional"}
                          </span>
                          <span className="inline-flex rounded-full border px-3 py-1 text-xs font-bold" style={theme.surface}>
                            {selectedCount}/{Number(group.max_select || 1)}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {group.options?.map((option) => {
                            const checked = isOptionSelected(group.id, option.id);

                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => toggleOption(group, option)}
                                className="flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition"
                                style={
                                  checked
                                    ? {
                                        ...theme.surface,
                                        borderColor: getThemeColor(theme, "primary"),
                                      }
                                    : theme.surface
                                }
                              >
                                <div>
                                  <p className="text-sm font-black" style={{ color: getThemeColor(theme, "text") }}>{option.name}</p>
                                  <p className="mt-1 text-xs" style={{ color: getThemeColor(theme, "muted") }}>
                                    {Number(option.price || 0) > 0
                                      ? `+${primaryMoney(option.price, restaurant)}`
                                      : "No extra cost"}
                                  </p>
                                </div>
                                <div
                                  className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-black"
                                  style={{
                                    backgroundColor: checked
                                      ? getThemeColor(theme, "primary")
                                      : `${getThemeColor(theme, "muted")}24`,
                                    color: checked ? "#ffffff" : getThemeColor(theme, "muted"),
                                  }}
                                >
                                  {checked ? "On" : "+"}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t px-5 py-4 sm:px-6" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: getThemeColor(theme, "muted") }}>
                    Final price
                  </p>
                  <p className="text-2xl font-black" style={{ color: getPriceColor(theme, theme.template) }}>
                    {primaryMoney(modalTotal, restaurant)}
                  </p>
                  {(() => {
                    const label = getSecondaryDisplay(modalTotal, restaurant);
                    return label ? (
                      <p className="mt-0.5 text-xs font-semibold tabular-nums" style={{ color: getThemeColor(theme, "muted") }}>
                        {label}
                      </p>
                    ) : null;
                  })()}
                </div>
                <button
                  type="button"
                  onClick={addConfiguredItemToCart}
                  disabled={!isOpen}
                  className={`${theme.buttons.primary.className} disabled:cursor-not-allowed disabled:opacity-60`}
                  style={theme.buttons.primary.style}
                >
                  Add to cart
                </button>
              </div>
              {itemModalError ? (
                <p className="mt-3 text-sm font-semibold" style={{ color: getThemeColor(theme, "accent") }}>
                  {itemModalError}
                </p>
              ) : null}
              {!isOpen ? (
                <p className="mt-3 text-sm font-semibold" style={{ color: getThemeColor(theme, "accent") }}>
                  This business is closed. Ordering is unavailable right now.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
