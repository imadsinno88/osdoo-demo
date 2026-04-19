import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";
import { useCart } from "../context/CartContext";
import VerifiedBadge from "../components/VerifiedBadge";
import { getMenuTheme } from "../utils/menuTheme";

function formatPrice(value) {
  return Number(value || 0).toFixed(2);
}

function getItemImage(item) {
  return item?.image || item?.photo || item?.thumbnail || null;
}

function getRestaurantLogo(restaurant) {
  return restaurant?.logo || restaurant?.logo_url || restaurant?.image || null;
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
  const openingMinutes = parseTimeToMinutes(restaurant?.opening_time);
  const closingMinutes = parseTimeToMinutes(restaurant?.closing_time);

  if (openingMinutes == null || closingMinutes == null) {
    return restaurant?.is_open === undefined ? true : Boolean(restaurant?.is_open);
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

function Icon({ name }) {
  const iconProps = {
    className: "h-5 w-5",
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
  };

  return <svg {...iconProps}>{icons[name] || icons.website}</svg>;
}

function RestaurantInitial({ name = "R", className = "h-16 w-16" }) {
  const letter = String(name).trim().charAt(0).toUpperCase() || "R";
  return (
    <div
      className={`flex ${className} items-center justify-center rounded-[inherit] bg-teal-50 text-2xl font-black text-teal-700 shadow-sm`}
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
      className={`relative z-10 shrink-0 ${theme.logo.className} ${
        stories.length ? "bg-gradient-to-tr from-pink-500 to-orange-400 p-[3px]" : "p-0"
      }`}
    >
      <div
        className={`overflow-hidden border bg-white p-[3px] shadow-[0_18px_45px_rgba(15,23,42,0.18)] ring-2 ring-white/80 ${theme.logo.className}`}
        style={theme.logo.style}
      >
        {logo ? (
          <img src={logo} alt={name} className={`${size} rounded-[inherit] object-cover`} />
        ) : (
          <RestaurantInitial name={name} className={size} />
        )}
      </div>
    </button>
  );
}

function getCategoryName(categories, categoryId) {
  return categories.find((category) => String(category.id) === String(categoryId))?.name || "Menu";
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

function MenuItemAddButton({ theme, isOpen, onClick, className = "" }) {
  const b = theme.buttons.add;
  const label = b.label ?? "Add";
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={!isOpen}
      aria-label="Add to order"
      className={`${b.className} ${className} transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60`.trim()}
      style={b.style}
    >
      {label === "+" ? <span aria-hidden="true">+</span> : label}
    </button>
  );
}

function MenuStats({ theme, categoriesCount, itemsCount, itemCount, subtotal }) {
  return (
    <div
      className={`border ${theme.card.className} ${theme.pad}`}
      style={{
        ...theme.card.style,
        background:
          theme.dark
            ? `linear-gradient(135deg, ${theme.primaryColor}24, #0f172a 55%, ${theme.accentColor}18)`
            : `linear-gradient(135deg, ${theme.primaryColor}12, #ffffff 50%, ${theme.accentColor}10)`,
      }}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: theme.palette.muted }}>
        Menu Experience
      </p>
      <h3 className={`mt-3 text-2xl font-black ${theme.title.className}`} style={theme.title.style}>
        {theme.personality}
      </h3>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {[
          ["Categories", categoriesCount],
          ["Items", itemsCount],
          ["Cart", itemCount],
          ["Subtotal", `$${formatPrice(subtotal)}`],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border px-4 py-4"
            style={{
              backgroundColor: theme.dark ? theme.palette.soft : theme.palette.surface,
              borderColor: theme.palette.border,
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: theme.palette.muted }}>
              {label}
            </p>
            <p className="mt-1 text-xl font-black" style={{ color: theme.palette.text }}>
              {value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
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
}) {
  const hasCover = Boolean(coverImage);
  const titleOnImage = hasCover ? "text-white" : theme.title.className;
  const textOnImage = hasCover ? { color: "rgba(255,255,255,0.84)" } : theme.muted;
  const statusPills = (
    <div className="flex flex-wrap gap-2">
      <span
        className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
          isOpen ? "bg-teal-50 text-teal-700" : "bg-red-50 text-red-600"
        }`}
      >
        {isOpen ? "Open now" : "Closed"}
      </span>
      <span
        className="inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em]"
        style={{
          backgroundColor: hasCover || theme.dark ? "rgba(255,255,255,0.14)" : `${theme.accentColor}18`,
          color: hasCover || theme.dark ? "#ffffff" : theme.accentColor,
        }}
      >
        {theme.label}
      </span>
    </div>
  );

  if (theme.header === "mado_market") {
    return (
      <section className="relative -mx-4 sm:mx-0">
        <div
          className={`relative h-56 overflow-hidden ${theme.hero.className} sm:h-72`}
          style={theme.hero.style}
        >
          {hasCover ? (
            <img src={coverImage} alt={restaurantName} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(135deg, ${theme.primaryColor}33, ${theme.accentColor}22)` }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/58" />
          <div className="absolute bottom-5 left-4 right-4 z-[2] flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-white/75">
                Mobile Menu
              </p>
              <h1 className="mt-1 max-w-[14rem] text-3xl font-black leading-tight tracking-tight text-white sm:max-w-none sm:text-5xl">
                {restaurantName}
              </h1>
            </div>
            <LogoMark
              logo={restaurantLogo}
              name={restaurantName}
              theme={theme}
              stories={stories}
              onOpenStory={() => openStoryViewer(0)}
              size="h-16 w-16"
            />
          </div>
        </div>

        <div className="relative z-[3] mx-4 -mt-5 rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.14)] sm:mx-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-xl font-black text-slate-950">
                  {restaurantName}
                </h2>
                {isVerified && <VerifiedBadge size={16} />}
              </div>
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                {restaurantDescription}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full ${theme.controls.heroPillClass} ${
                isOpen ? "bg-teal-50 text-teal-700" : "bg-red-50 text-red-600"
              }`}
            >
              {isOpen ? "Open" : "Closed"}
            </span>
          </div>
        </div>
      </section>
    );
  }

  if (theme.header === "compact_top") {
    return (
      <section
        className={`border ${theme.hero.className} px-4 py-4 shadow-sm sm:px-5`}
        style={theme.hero.style}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <LogoMark
              logo={restaurantLogo}
              name={restaurantName}
              theme={theme}
              stories={stories}
              onOpenStory={() => openStoryViewer(0)}
              size="h-12 w-12"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-2xl font-black tracking-tight" style={theme.title.style}>
                  {restaurantName}
                </h1>
                {isVerified && <VerifiedBadge size={16} />}
              </div>
              <p className="truncate text-sm" style={theme.muted}>
                {theme.template === "fast_food" ? "Quick picks, favorites, and fresh plates" : `${itemsCount} items - ${categoriesCount} categories`}
              </p>
            </div>
          </div>
          {statusPills}
        </div>
      </section>
    );
  }

  if (theme.header === "centered_elegant") {
    return (
      <section
        className={`relative overflow-hidden border text-center ${theme.hero.className} px-5 py-8 sm:px-8 sm:py-10`}
        style={theme.hero.style}
      >
        {hasCover ? (
          <div className="absolute inset-x-0 top-0 h-28 overflow-hidden sm:h-32">
            <img src={coverImage} alt={restaurantName} className="h-full w-full object-cover opacity-80" />
            <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-white" />
          </div>
        ) : null}

        <div className="relative z-[1] mx-auto flex max-w-3xl flex-col items-center">
          <LogoMark
            logo={restaurantLogo}
            name={restaurantName}
            theme={theme}
            stories={stories}
            onOpenStory={() => openStoryViewer(0)}
            size="h-20 w-20 sm:h-24 sm:w-24"
          />
          <div className="mt-5 flex items-center justify-center gap-2">
            <h1 className={`${theme.headline} font-black tracking-tight`} style={theme.title.style}>
              {restaurantName}
            </h1>
            {isVerified && <VerifiedBadge size={16} />}
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-7 sm:text-base" style={theme.muted}>
            {restaurantDescription}
          </p>
          <div className="mt-5">{statusPills}</div>
        </div>
      </section>
    );
  }

  if (theme.header === "split") {
    return (
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch">
        <div
          className={`relative min-h-[260px] overflow-hidden border ${theme.hero.className} lg:min-h-[380px]`}
          style={theme.hero.style}
        >
          {hasCover ? (
            <img src={coverImage} alt={restaurantName} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(135deg, ${theme.primaryColor}22, ${theme.accentColor}18)` }}
            />
          )}
          <div className="absolute left-5 top-5 z-[2]">
            <LogoMark
              logo={restaurantLogo}
              name={restaurantName}
              theme={theme}
              stories={stories}
              onOpenStory={() => openStoryViewer(0)}
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 z-[1] h-28 bg-gradient-to-t from-black/55 to-transparent" />
        </div>
        <div className={`flex flex-col justify-center border ${theme.card.className} p-5 sm:p-7`} style={theme.card.style}>
          {statusPills}
          <div className="mt-5 flex items-center gap-2">
            <h1 className={`${theme.headline} font-black tracking-tight`} style={theme.title.style}>
              {restaurantName}
            </h1>
            {isVerified && <VerifiedBadge size={16} />}
          </div>
          <p className="mt-4 text-base leading-8" style={theme.muted}>
            {restaurantDescription}
          </p>
          {theme.showStats ? (
            <div className="mt-5">
              <MenuStats
                theme={theme}
                categoriesCount={categoriesCount}
                itemsCount={itemsCount}
                itemCount={itemCount}
                subtotal={subtotal}
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border px-4 py-3" style={{ borderColor: theme.palette.border, backgroundColor: theme.palette.soft }}>
                <p className="text-xs font-bold uppercase tracking-[0.18em]" style={theme.muted}>Categories</p>
                <p className="mt-1 text-xl font-black" style={theme.title.style}>{categoriesCount}</p>
              </div>
              <div className="rounded-2xl border px-4 py-3" style={{ borderColor: theme.palette.border, backgroundColor: theme.palette.soft }}>
                <p className="text-xs font-bold uppercase tracking-[0.18em]" style={theme.muted}>Items</p>
                <p className="mt-1 text-xl font-black" style={theme.title.style}>{itemsCount}</p>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (theme.header === "dark_hero") {
    return (
      <section
        className={`relative overflow-hidden border ${theme.hero.className} p-5 sm:p-8`}
        style={{
          ...theme.hero.style,
          background:
            hasCover
              ? `${theme.hero.overlay}, url(${coverImage}) center/cover`
              : `linear-gradient(135deg, #020617, ${theme.primaryColor}44 55%, ${theme.accentColor}33)`,
        }}
      >
        <div className="relative z-[2] grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <div className="mb-5 flex items-center gap-4">
              <LogoMark
                logo={restaurantLogo}
                name={restaurantName}
                theme={theme}
                stories={stories}
                onOpenStory={() => openStoryViewer(0)}
                size="h-16 w-16"
              />
              {statusPills}
            </div>
            <div className="flex items-center gap-2">
              <h1 className={`${theme.headline} font-black leading-tight tracking-tight text-white`}>
                {restaurantName}
              </h1>
              {isVerified && <VerifiedBadge size={16} />}
            </div>
            <p className="mt-4 max-w-2xl text-base leading-8 text-white/78">
              {restaurantDescription}
            </p>
          </div>

          {theme.showStats ? (
            <MenuStats
              theme={theme}
              categoriesCount={categoriesCount}
              itemsCount={itemsCount}
              itemCount={itemCount}
              subtotal={subtotal}
            />
          ) : (
            <div className="rounded-[22px] border border-white/10 bg-white/10 p-5 backdrop-blur">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-white/55">
                Menu Style
              </p>
              <p className="mt-3 text-2xl font-black text-white">
                {theme.personality}
              </p>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      className={`relative overflow-hidden border ${theme.hero.className} p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-7`}
      style={
        hasCover
          ? {
              ...theme.hero.style,
              backgroundImage: `linear-gradient(90deg, rgba(15,23,42,0.74), rgba(15,23,42,0.12)), url(${coverImage})`,
              backgroundPosition: "center",
              backgroundSize: "cover",
            }
          : theme.hero.style
      }
    >
      <div className="relative z-[1] grid grid-cols-1 gap-5 lg:grid-cols-[1fr_0.7fr] lg:items-end">
        <div>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <LogoMark
              logo={restaurantLogo}
              name={restaurantName}
              theme={theme}
              stories={stories}
              onOpenStory={() => openStoryViewer(0)}
            />
            <div className="min-w-0">
              <div className="mb-3">{statusPills}</div>
              <div className="flex items-center gap-2">
                <h1 className={`${theme.headline} font-black leading-tight tracking-tight ${titleOnImage}`} style={hasCover ? undefined : theme.title.style}>
                  {restaurantName}
                </h1>
                {isVerified && <VerifiedBadge size={16} />}
              </div>
              <p className="mt-3 max-w-2xl text-base leading-8" style={textOnImage}>
                {restaurantDescription}
              </p>
            </div>
          </div>
        </div>

        {theme.showStats ? (
          <MenuStats
            theme={theme}
            categoriesCount={categoriesCount}
            itemsCount={itemsCount}
            itemCount={itemCount}
            subtotal={subtotal}
          />
        ) : null}
      </div>
    </section>
  );
}

function CategoryNavigation({ categories, activeCategory, setActiveCategory, theme }) {
  const scrollerRef = useRef(null);
  const chip = theme.category.chipBaseClass;
  const allCategories = [{ id: "all", name: "All" }, ...categories];
  const sticky = ["mado_tabs", "floating_bar", "sticky_chips"].includes(theme.categories);
  const framed = !["underline_tabs", "stacked"].includes(theme.categories);

  useEffect(() => {
    const activeButton = scrollerRef.current?.querySelector("[data-active='true']");
    activeButton?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeCategory]);

  if (theme.categories === "underline_tabs") {
    return (
      <div className="mt-5 border-b" style={{ borderColor: theme.palette.border }}>
        <div ref={scrollerRef} className="flex max-h-10 gap-2 overflow-x-auto py-0.5">
          {allCategories.map((category) => {
            const active = String(activeCategory) === String(category.id);
            return (
              <button
                key={category.id}
                type="button"
                data-active={active ? "true" : "false"}
                onClick={() => setActiveCategory(String(category.id))}
                className="inline-flex h-10 max-h-10 shrink-0 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-95"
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

  return (
    <div
      className={`${sticky ? "sticky top-16 z-30" : ""} ${theme.categories === "mado_tabs" ? "-mx-4 sm:mx-0" : ""} mt-5 ${
        framed ? `border p-2 ${theme.card.className}` : ""
      }`}
      style={framed ? theme.card.style : undefined}
    >
      <div ref={scrollerRef} className="flex max-h-10 gap-2 overflow-x-auto py-0.5">
        {allCategories.map((category) => {
          const active = String(activeCategory) === String(category.id);
          return (
            <button
              key={category.id}
              type="button"
              data-active={active ? "true" : "false"}
              onClick={() => setActiveCategory(String(category.id))}
              className={`${chip} border ${active ? "ring-2 ring-offset-1" : ""}`}
              style={active ? theme.category.activeStyle : theme.category.inactiveStyle}
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ItemImage({ item, className, theme }) {
  const image = getItemImage(item);
  return (
    <div className={`relative shrink-0 overflow-hidden ${className}`} style={theme.soft}>
      {image ? (
        <img src={image} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-3xl font-black text-slate-400">
          {String(item.name || "M").charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

function GridItemCard({ item, theme, isOpen, openItemModal, variant = "default" }) {
  const promo = variant === "promo";
  const openItem = () => {
    if (isOpen) openItemModal(item);
  };

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={openItem}
      onKeyDown={(event) => {
        if (!isOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openItem();
        }
      }}
      className={`group cursor-pointer overflow-hidden border transition-all duration-150 hover:opacity-95 active:scale-[0.99] ${theme.card.className}`}
      style={theme.card.style}
    >
      <ItemImage item={item} className={promo ? "h-52 sm:h-60" : theme.image} theme={theme} />
      <div className={theme.pad}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              className={`truncate ${theme.typography.title} ${theme.title.className}`}
              style={theme.title.style}
            >
              {item.name}
            </h3>
            <p className={`mt-2 line-clamp-2 min-h-[42px] ${theme.typography.subtitle}`} style={theme.muted}>
              {item.description || "Prepared fresh and served with care."}
            </p>
          </div>
          {promo ? (
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: theme.accentColor }}
            >
              Popular
            </span>
          ) : null}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className={theme.typography.price} style={{ color: theme.template === "bold" ? theme.accentColor : theme.palette.text }}>
            ${formatPrice(item.price)}
          </p>
          <MenuItemAddButton theme={theme} isOpen={isOpen} onClick={openItem} />
        </div>
      </div>
    </article>
  );
}

function MadoItemCard({ item, theme, isOpen, openItemModal }) {
  const openItem = () => {
    if (isOpen) openItemModal(item);
  };

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={openItem}
      onKeyDown={(event) => {
        if (!isOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openItem();
        }
      }}
      className={`relative flex cursor-pointer gap-3 overflow-hidden p-3 transition-all duration-150 hover:opacity-95 active:scale-[0.99] ${theme.card.className}`}
      style={theme.card.style}
    >
      <ItemImage item={item} className="h-24 w-24 shrink-0 rounded-[18px]" theme={theme} />
      <div className="flex min-w-0 flex-1 flex-col pr-12">
        <div className="min-w-0">
          <h3 className={`truncate ${theme.typography.title}`} style={{ color: theme.palette.text }}>
            {item.name}
          </h3>
          <p className={`mt-1 line-clamp-2 ${theme.typography.subtitle}`} style={{ color: theme.palette.muted }}>
            {item.description || "Prepared fresh and served with care."}
          </p>
        </div>
        <div className="mt-auto flex items-center pt-3">
          <p className={theme.typography.price} style={{ color: theme.palette.text }}>
            ${formatPrice(item.price)}
          </p>
        </div>
      </div>
      <MenuItemAddButton theme={theme} isOpen={isOpen} onClick={openItem} />
    </article>
  );
}

function RowItem({ item, theme, isOpen, openItemModal, compact = false }) {
  const openItem = () => {
    if (isOpen) openItemModal(item);
  };

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={openItem}
      onKeyDown={(event) => {
        if (!isOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openItem();
        }
      }}
      className={`flex cursor-pointer gap-4 border transition-all duration-150 hover:opacity-95 active:scale-[0.99] ${theme.card.className} ${compact ? "p-3" : "p-4"}`}
      style={theme.card.style}
    >
      <ItemImage item={item} className={`${compact ? "h-16 w-16" : "h-[88px] w-[88px] sm:h-24 sm:w-24"} rounded-2xl`} theme={theme} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-w-0">
          <h3
            className={`truncate ${theme.typography.title} ${theme.title.className}`}
            style={theme.title.style}
          >
            {item.name}
          </h3>
          <p className={`${compact ? "line-clamp-1" : "line-clamp-2"} mt-1 ${theme.typography.subtitle}`} style={theme.muted}>
            {item.description || "Prepared fresh and served with care."}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <p className={theme.typography.price} style={{ color: theme.template === "bold" ? theme.accentColor : theme.primaryColor }}>
            ${formatPrice(item.price)}
          </p>
          <MenuItemAddButton
            theme={theme}
            isOpen={isOpen}
            onClick={openItem}
          />
        </div>
      </div>
    </article>
  );
}

function ItemDisplay({
  theme,
  items,
  categories,
  activeCategory,
  isOpen,
  openItemModal,
  openAccordion,
  setOpenAccordion,
}) {
  const activeItems =
    activeCategory === "all"
      ? items
      : items.filter((item) => String(item.category_id) === String(activeCategory));
  const groups = groupItemsByCategory(activeCategory === "all" ? items : activeItems, categories);

  if (activeItems.length === 0) {
    return (
      <div className="mt-6 rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-sm">
        <h3 className="text-lg font-black text-slate-900">No items found</h3>
        <p className="mt-2 text-sm text-slate-500">
          Try another category or come back later for updated menu items.
        </p>
      </div>
    );
  }

  if (theme.items === "minimal_rows") {
    return (
      <section className="mb-6 mt-6 space-y-4">
        {activeItems.map((item) => (
          <RowItem key={item.id} item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} />
        ))}
      </section>
    );
  }

  if (theme.items === "compact_rows") {
    return (
      <section className="mb-6 mt-6 space-y-4">
        {activeItems.map((item) => (
          <RowItem key={item.id} item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} compact />
        ))}
      </section>
    );
  }

  if (theme.items === "mado_market_list") {
    return (
      <section className="mb-6 mt-5 space-y-6">
        {groups.map((group) => (
          <div key={group.category.id}>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Section
                </p>
                <h2 className="text-xl font-black text-slate-950">
                  {group.category.name}
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">
                {group.items.length}
              </span>
            </div>
            <div className="space-y-4">
              {group.items.map((item) => (
                <MadoItemCard
                  key={item.id}
                  item={item}
                  theme={theme}
                  isOpen={isOpen}
                  openItemModal={openItemModal}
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
      <section className="mb-6 mt-6 space-y-6">
        {groups.map((group) => (
          <div key={group.category.id}>
            <div className="mb-4 flex items-end justify-between gap-4 border-b pb-3" style={{ borderColor: theme.palette.border }}>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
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
            <div className="space-y-4">
              {group.items.map((item) => (
                <RowItem key={item.id} item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (theme.items === "accordion") {
    return (
      <section className="mb-6 mt-6 space-y-4">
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
                <div className="space-y-4 border-t p-4" style={{ borderColor: theme.palette.border }}>
                  {group.items.map((item) => (
                    <RowItem key={item.id} item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} compact />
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
      <section className="mb-6 mt-6 space-y-6">
        {groups.map((group) => (
          <div key={group.category.id}>
            <h2 className="mb-4 text-2xl font-black" style={theme.title.style}>
              {group.category.name}
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {group.items.map((item) => (
                <div key={item.id} className="w-[280px] shrink-0">
                  <GridItemCard item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} />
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
      <section className="mb-6 mt-6 space-y-6">
        {groups.map((group, index) => (
          <div
            key={group.category.id}
            className={`grid grid-cols-1 gap-5 lg:grid-cols-[0.42fr_0.58fr] ${index % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}
          >
            <div className={`border ${theme.card.className} p-6`} style={theme.card.style}>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                Featured Category
              </p>
              <h2 className="mt-3 text-3xl font-black" style={theme.title.style}>
                {group.category.name}
              </h2>
              <p className="mt-3 text-sm leading-7" style={theme.muted}>
                Explore the restaurant story through this curated category.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {group.items.map((item) => (
                <GridItemCard key={item.id} item={item} theme={theme} isOpen={isOpen} openItemModal={openItemModal} />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className={`mb-6 mt-6 ${theme.grid}`}>
      {activeItems.map((item) => (
        <GridItemCard
          key={item.id}
          item={item}
          theme={theme}
          isOpen={isOpen}
          openItemModal={openItemModal}
          variant={theme.items === "promo_cards" ? "promo" : "default"}
        />
      ))}
    </section>
  );
}

function ContactFooter({ restaurantName, contactCards, socialLinks, theme }) {
  if (!contactCards.length && !socialLinks.length) return null;

  return (
    <footer
      className={`mt-8 overflow-hidden border p-5 sm:p-7 ${theme.card.className}`}
      style={theme.footer.style}
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
            Guest Support
          </p>
          <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl" style={theme.footer.textStyle}>
            Contact & Hours
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-7 sm:text-base" style={theme.footer.mutedStyle}>
            Need help with an order or planning a visit? Use the official contact
            channels for {restaurantName}.
          </p>

          {socialLinks.length > 0 ? (
            <div className="mt-6 flex flex-wrap gap-2">
              {socialLinks.map((link) => (
                <a
                  key={link.key}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition-all duration-150 active:scale-95"
                  style={theme.footer.chipStyle}
                >
                  <Icon name={link.icon} />
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {contactCards.map((card) => {
            const content = (
              <>
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: theme.footerMode === "dark_panel" ? "rgba(255,255,255,0.08)" : `${theme.primaryColor}14`,
                    color: theme.footerMode === "dark_panel" ? "#ffffff" : theme.primaryColor,
                  }}
                >
                  <Icon name={card.icon} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black" style={theme.footer.textStyle}>
                    {card.title}
                  </p>
                  <p className="mt-1 truncate text-sm font-semibold" style={theme.footer.mutedStyle}>
                    {card.text}
                  </p>
                  <p className="mt-1 text-xs" style={theme.footer.mutedStyle}>
                    {card.description}
                  </p>
                </div>
              </>
            );

            const className = "flex min-w-0 items-start gap-3 rounded-xl border p-4 text-left transition-all duration-150 active:scale-95";

            if (card.href) {
              return (
                <a
                  key={card.key}
                  href={card.href}
                  target={["whatsapp", "address"].includes(card.key) ? "_blank" : undefined}
                  rel={["whatsapp", "address"].includes(card.key) ? "noreferrer" : undefined}
                  className={className}
                  style={theme.footer.chipStyle}
                >
                  {content}
                </a>
              );
            }

            return (
              <div key={card.key} className={className} style={theme.footer.chipStyle}>
                {content}
              </div>
            );
          })}
        </div>
      </div>
    </footer>
  );
}

function CartReviewSheet({
  open,
  onClose,
  cart,
  subtotal,
  itemCount,
  theme,
  slug,
  increaseQuantity,
  decreaseQuantity,
  removeFromCart,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:items-center">
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-[28px] border shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
        style={{
          backgroundColor: theme.palette.surface,
          borderColor: theme.palette.border,
          color: theme.palette.text,
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b px-4 py-4 sm:px-5" style={{ borderColor: theme.palette.border }}>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: theme.palette.muted }}>
              Review cart
            </p>
            <h2 className="mt-1 text-xl font-black" style={{ color: theme.palette.text }}>
              {itemCount} item{itemCount === 1 ? "" : "s"} ready
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart review"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-black transition-all duration-150 active:scale-95"
            style={{
              backgroundColor: theme.palette.soft,
              borderColor: theme.palette.border,
              color: theme.palette.text,
            }}
          >
            ×
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto px-4 py-4 sm:px-5">
          {cart.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-5 py-8 text-center" style={{ borderColor: theme.palette.border }}>
              <p className="text-sm font-bold" style={{ color: theme.palette.muted }}>
                Your cart is empty.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => {
                const quantity = Number(item.quantity || 1);
                const lineTotal = Number(item.price || 0) * quantity;
                const options = Array.isArray(item.selected_options) ? item.selected_options : [];

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border p-4"
                    style={{
                      backgroundColor: theme.palette.soft,
                      borderColor: theme.palette.border,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-black" style={{ color: theme.palette.text }}>
                          {item.item_name || item.name || "Item"}
                        </h3>
                        {options.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {options.map((option, index) => (
                              <span
                                key={`${option.id || option.name}-${index}`}
                                className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: theme.palette.surface,
                                  borderColor: theme.palette.border,
                                  color: theme.palette.muted,
                                }}
                              >
                                {option.name}
                                {Number(option.price || 0) > 0 ? ` +$${formatPrice(option.price)}` : ""}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-base font-black" style={{ color: theme.palette.text }}>
                          ${formatPrice(lineTotal)}
                        </p>
                        <p className="mt-1 text-xs font-semibold" style={{ color: theme.palette.muted }}>
                          ${formatPrice(item.price)} each
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-xl border" style={{ borderColor: theme.palette.border }}>
                        <button
                          type="button"
                          onClick={() => decreaseQuantity(item.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-l-xl text-lg font-black transition-all duration-150 active:scale-95"
                          style={{ color: theme.palette.text }}
                        >
                          -
                        </button>
                        <span className="min-w-10 text-center text-sm font-black" style={{ color: theme.palette.text }}>
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => increaseQuantity(item.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-r-xl text-lg font-black transition-all duration-150 active:scale-95"
                          style={{ color: theme.palette.text }}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-xl border px-3 py-2 text-xs font-black uppercase tracking-[0.14em] transition-all duration-150 active:scale-95"
                        style={{
                          backgroundColor: theme.dark ? "rgba(239,68,68,0.12)" : "#FEF2F2",
                          borderColor: theme.dark ? "rgba(248,113,113,0.22)" : "#FECACA",
                          color: theme.dark ? "#FCA5A5" : "#DC2626",
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t px-4 py-4 sm:px-5" style={{ borderColor: theme.palette.border }}>
          <div className="mb-4 flex items-center justify-between gap-4">
            <span className="text-sm font-bold" style={{ color: theme.palette.muted }}>
              Subtotal
            </span>
            <span className="text-2xl font-black" style={{ color: theme.palette.text }}>
              ${formatPrice(subtotal)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border px-4 py-2 text-sm font-black transition-all duration-150 active:scale-95"
              style={{
                backgroundColor: theme.palette.soft,
                borderColor: theme.palette.border,
                color: theme.palette.text,
              }}
            >
              Keep browsing
            </button>

            {cart.length > 0 ? (
              <Link
                to={`/checkout/${slug}`}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl px-4 py-2 text-sm font-black no-underline transition-all duration-150 active:scale-95"
                style={theme.buttons.primary.style}
              >
                Checkout
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center rounded-xl px-4 py-2 text-sm font-black opacity-60"
                style={theme.buttons.primary.style}
              >
                Checkout
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PublicMenuPage() {
  const { slug } = useParams();
  const {
    cart,
    addToCart,
    itemCount,
    subtotal,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
  } = useCart();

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
  const [stories, setStories] = useState([]);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState(0);
  const [openAccordion, setOpenAccordion] = useState("");
  const [scheduleNow, setScheduleNow] = useState(() => Date.now());
  const [cartReviewOpen, setCartReviewOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError("");

        const [menuRes, storiesRes] = await Promise.all([
          api.get(`/public/menu/${slug}`),
          api.get(`/public/stories/${slug}`).catch(() => ({ data: { stories: [] } })),
        ]);

        setRestaurant(menuRes?.data?.restaurant || null);
        setCategories(Array.isArray(menuRes?.data?.categories) ? menuRes.data.categories : []);
        setItems(Array.isArray(menuRes?.data?.items) ? menuRes.data.items : []);
        setStories(Array.isArray(storiesRes?.data?.stories) ? storiesRes.data.stories : []);
      } catch (err) {
        console.error("Failed to load public menu:", err);
        setError(err?.response?.data?.message || err?.message || "Failed to load menu.");
        setRestaurant(null);
        setCategories([]);
        setItems([]);
        setStories([]);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [slug]);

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
  const activeCategoryName = useMemo(
    () => (activeCategory === "all" ? "All items" : getCategoryName(categories, activeCategory)),
    [activeCategory, categories]
  );

  const restaurantName = restaurant?.name || "Restaurant";
  const restaurantDescription = restaurant?.description || "Fresh items, smooth ordering, and a premium menu experience.";
  const coverImage = restaurant?.cover_image || restaurant?.cover || null;
  const restaurantLogo = getRestaurantLogo(restaurant);
  const isVerified = Boolean(restaurant?.is_verified) || Boolean(restaurant?.verified);
  const isOpen = useMemo(
    () => getEffectiveRestaurantOpenState(restaurant || {}, new Date(scheduleNow)),
    [restaurant, scheduleNow]
  );
  const activeStory = stories[activeStoryIndex] || null;
  const openingHours =
    restaurant?.opening_time && restaurant?.closing_time
      ? `${formatScheduleTime(restaurant.opening_time)} - ${formatScheduleTime(restaurant.closing_time)}`
      : "";
  const contactCards = useMemo(() => getContactCards(restaurant || {}, openingHours), [restaurant, openingHours]);
  const socialLinks = useMemo(() => getSocialLinks(restaurant || {}), [restaurant]);

  async function openItemModal(item) {
    if (!isOpen) {
      alert("Restaurant is currently closed.");
      return;
    }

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
  }

  function isOptionSelected(groupId, optionId) {
    const selected = selectedOptions[String(groupId)] || [];
    return selected.some((option) => Number(option.id) === Number(optionId));
  }

  function getSelectedOptionLines() {
    return Object.values(selectedOptions)
      .flat()
      .map((option) => ({
        id: option.id,
        name: option.name,
        price: Number(option.price || 0),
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
      alert("Restaurant is currently closed.");
      return;
    }

    if (itemGroups.length > 0 && !validateRequiredGroups()) {
      alert("Please complete the required selections first.");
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
    });

    closeItemModal();
  }

  const modalTotal = useMemo(() => {
    if (!selectedItem) return 0;
    return Number(selectedItem.price || 0) + getSelectedOptionsTotal();
  }, [selectedItem, selectedOptions]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-7xl animate-pulse space-y-5">
          <div className="h-16 rounded-2xl bg-white" />
          <div className="h-56 rounded-[32px] bg-white" />
          <div className="h-16 rounded-[28px] bg-white" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="h-80 rounded-[28px] bg-white" />
            <div className="h-80 rounded-[28px] bg-white" />
            <div className="h-80 rounded-[28px] bg-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={`min-h-screen pb-24 ${theme.container.className}`} style={theme.container.style}>
        <div
          className="sticky top-0 z-40 border-b backdrop-blur-xl"
          style={{
            backgroundColor: theme.dark ? "rgba(2,6,23,0.88)" : "rgba(255,255,255,0.9)",
            borderColor: theme.dark ? "rgba(255,255,255,0.1)" : "rgba(226,232,240,0.7)",
          }}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/restaurants"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-bold shadow-sm transition-all duration-150 active:scale-95"
                style={{
                  backgroundColor: theme.dark ? "rgba(255,255,255,0.08)" : "#ffffff",
                  borderColor: theme.dark ? "rgba(255,255,255,0.12)" : "#e2e8f0",
                  color: theme.dark ? "#ffffff" : "#0f172a",
                }}
              >
                Back
              </Link>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-black sm:text-base" style={theme.title.style}>
                  {restaurantName}
                </h1>
                <p className="truncate text-xs" style={theme.muted}>
                  {activeCategoryName} - {items.length} items
                </p>
              </div>
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCartReviewOpen(true)}
                className={`${theme.buttons.primary.className} inline-flex shrink-0 gap-2`}
                style={theme.buttons.primary.style}
              >
                <span>{itemCount}</span>
                <span>-</span>
                <span>${formatPrice(subtotal)}</span>
              </button>
            )}
          </div>
        </div>

        <main className={`mx-auto ${theme.shell} px-4 ${theme.container.className}`}>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
              {error}
            </div>
          ) : null}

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
          />

          <div>
            <CategoryNavigation
              categories={categories}
              activeCategory={activeCategory}
              setActiveCategory={setActiveCategory}
              theme={theme}
            />

            <ItemDisplay
              theme={theme}
              items={items}
              categories={categories}
              activeCategory={activeCategory}
              isOpen={isOpen}
              openItemModal={openItemModal}
              openAccordion={openAccordion}
              setOpenAccordion={setOpenAccordion}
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
          <div className="fixed bottom-4 left-1/2 z-50 w-[92%] max-w-xl -translate-x-1/2">
            <button
              type="button"
              onClick={() => setCartReviewOpen(true)}
              className="flex min-h-[56px] items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition-all duration-150 hover:opacity-95 active:scale-95"
              style={theme.cartBar.style}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em]" style={theme.cartBar.mutedStyle}>
                  Ready to order
                </p>
                <p className="truncate text-base font-black sm:text-lg" style={theme.cartBar.priceStyle}>
                  {itemCount} item{itemCount > 1 ? "s" : ""} in cart
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-semibold" style={theme.cartBar.mutedStyle}>
                  Subtotal
                </p>
                <p className="text-xl font-black" style={theme.cartBar.priceStyle}>
                  ${formatPrice(subtotal)}
                </p>
              </div>
            </button>
          </div>
        )}
      </div>

      <CartReviewSheet
        open={cartReviewOpen}
        onClose={() => setCartReviewOpen(false)}
        cart={cart}
        subtotal={subtotal}
        itemCount={itemCount}
        theme={theme}
        slug={slug}
        increaseQuantity={increaseQuantity}
        decreaseQuantity={decreaseQuantity}
        removeFromCart={removeFromCart}
      />

      {showStoryViewer && activeStory && (
        <div className="fixed inset-0 z-[120] bg-slate-900/95 p-3 sm:p-6">
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-slate-950 shadow-[0_24px_80px_rgba(15,23,42,0.45)]">
            <div className="border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="mb-3 flex gap-2">
                {stories.map((story, index) => (
                  <div key={story.id || index} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-100"
                      style={{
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
                      {activeStory.image ? (
                        <img
                          src={activeStory.image}
                          alt={activeStory.caption || restaurantName}
                          className="h-10 w-10 rounded-[14px] object-cover"
                        />
                      ) : (
                        <RestaurantInitial name={restaurantName} className="h-10 w-10" />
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[28px] bg-black">
                {activeStory.image ? (
                  <img
                    src={activeStory.image}
                    alt={activeStory.caption || restaurantName}
                    className="h-full w-full bg-black object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 px-8 text-center">
                    <RestaurantInitial name={restaurantName} />
                    <h3 className="mt-5 text-2xl font-black text-white">{restaurantName}</h3>
                    <p className="mt-3 max-w-lg text-sm leading-7 text-white/70 sm:text-base">
                      {activeStory.caption || "Restaurant story"}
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
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.20)]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h3 className="truncate text-xl font-black text-slate-900">{selectedItem.name}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Base price: ${formatPrice(selectedItem.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeItemModal}
                aria-label="Close item options"
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-700 shadow-sm"
              >
                ×
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
              {loadingGroups ? (
                <div className="space-y-3">
                  <div className="h-24 animate-pulse rounded-[24px] bg-slate-100" />
                  <div className="h-24 animate-pulse rounded-[24px] bg-slate-100" />
                </div>
              ) : itemGroups.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
                  <h4 className="text-lg font-black text-slate-900">No extra options</h4>
                  <p className="mt-2 text-sm text-slate-500">
                    This item can be added directly to the cart.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {itemGroups.map((group) => {
                    const selectedCount = selectedOptions[String(group.id)]?.length || 0;

                    return (
                      <div key={group.id} className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-black text-slate-900">{group.name}</h4>
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                              group.is_required ? "bg-[#FFF1EE] text-[#F97360]" : "bg-[#ECFEFF] text-teal-700"
                            }`}
                          >
                            {group.is_required ? "Required" : "Optional"}
                          </span>
                          <span className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">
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
                                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                                  checked ? "border-teal-500 bg-white shadow-sm" : "border-slate-200 bg-white"
                                }`}
                              >
                                <div>
                                  <p className="text-sm font-black text-slate-900">{option.name}</p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {Number(option.price || 0) > 0 ? `+$${formatPrice(option.price)}` : "No extra cost"}
                                  </p>
                                </div>
                                <div
                                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                                    checked ? "bg-[#14B8A6] text-white" : "bg-slate-100 text-slate-400"
                                  }`}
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

            <div className="border-t border-slate-200 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Final price
                  </p>
                  <p className="text-2xl font-black text-slate-950">${formatPrice(modalTotal)}</p>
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
              {!isOpen ? <p className="mt-3 text-sm font-semibold text-red-600">Restaurant is currently closed.</p> : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
