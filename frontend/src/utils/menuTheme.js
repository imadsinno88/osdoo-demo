import { MENU_TEMPLATES, MENU_TEMPLATE_VALUES } from "../constants/menuTemplates";

/** Set `VITE_MENU_DEBUG=1` only for local diagnostics; never in production. */
export const MENU_DEBUG_UI_ENABLED = import.meta.env.VITE_MENU_DEBUG === "1";

function normalizeTemplate(value) {
  const template = String(value || "").toLowerCase().trim();
  return MENU_TEMPLATE_VALUES.includes(template) ? template : "modern";
}

function normalizeColor(value, fallback) {
  const color = String(value || "").trim();
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? color : fallback;
}

function normalizeStyle(value, template) {
  if (template === "dark_premium") return "dark";
  return String(value || "").toLowerCase().trim() === "dark" ? "dark" : "light";
}

function alpha(hex, opacity) {
  const clean = normalizeColor(hex, "#14B8A6").replace("#", "");
  return `#${clean}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0")}`;
}

/** Relative luminance for WCAG-style contrast pick on solid fills */
function channelLuminance(s) {
  const c = parseInt(s, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexLuminance(hex) {
  const h = normalizeColor(hex, "#14B8A6").replace("#", "");
  const r = channelLuminance(h.slice(0, 2));
  const g = channelLuminance(h.slice(2, 4));
  const b = channelLuminance(h.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Pick readable text on a solid `hex` background */
function contrastOnSolid(hex) {
  return hexLuminance(hex) > 0.62 ? "#0f172a" : "#ffffff";
}

function layoutForTemplate(template) {
  switch (template) {
    case "minimal":
      return { cardMode: "flat", categoryTone: "neutral", addVariant: "primary" };
    case "bold":
      return { cardMode: "default", categoryTone: "bold", addVariant: "primaryAccent", priceScale: "xl" };
    case "elegant":
      return { cardMode: "soft", categoryTone: "ghost", addVariant: "primary" };
    case "dark_premium":
      return { cardMode: "glass", categoryTone: "softDark", addVariant: "softDark" };
    case "cafe":
      return { cardMode: "warm", categoryTone: "warm", addVariant: "accent" };
    case "fast_food":
      return { cardMode: "default", categoryTone: "highContrast", addVariant: "iconFast" };
    case "mado":
      return { cardMode: "default", categoryTone: "neutral", addVariant: "floatingPlus" };
    case "compact":
      return { cardMode: "dense", categoryTone: "neutral", addVariant: "icon" };
    default:
      return { cardMode: "default", categoryTone: "neutral", addVariant: "primary" };
  }
}

function typographyForTemplate(template) {
  const base = {
    title: "text-lg font-semibold tracking-tight",
    subtitle: "text-sm leading-6",
    price: "text-xl font-semibold tracking-tight",
    meta: "text-xs font-semibold",
  };

  const map = {
    minimal: {
      title: "text-base font-semibold tracking-tight",
      subtitle: "text-xs leading-5",
      price: "text-base font-semibold tracking-tight",
      meta: "text-[11px] font-medium",
    },
    compact: {
      title: "text-base font-semibold tracking-tight",
      subtitle: "text-xs leading-5",
      price: "text-lg font-black tracking-tight",
      meta: "text-[11px] font-semibold",
    },
    cards: {
      title: "text-lg font-bold tracking-tight",
      subtitle: "text-sm leading-6",
      price: "text-xl font-black tracking-tight",
      meta: "text-xs font-bold",
    },
    bold: {
      title: "text-xl font-black tracking-tight",
      subtitle: "text-sm leading-6",
      price: "text-3xl font-black tracking-tight",
      meta: "text-xs font-black uppercase tracking-[0.16em]",
    },
    elegant: {
      title: "text-lg font-semibold tracking-tight",
      subtitle: "text-sm leading-7",
      price: "text-lg font-semibold tracking-tight",
      meta: "text-xs font-medium",
    },
    dark_premium: {
      title: "text-lg font-semibold tracking-tight",
      subtitle: "text-sm leading-6",
      price: "text-xl font-semibold tracking-tight",
      meta: "text-xs font-semibold",
    },
    fast_food: {
      title: "text-base font-black tracking-tight",
      subtitle: "text-xs leading-5",
      price: "text-xl font-black tracking-tight",
      meta: "text-[11px] font-black uppercase tracking-[0.14em]",
    },
    cafe: {
      title: "text-lg font-semibold tracking-tight",
      subtitle: "text-sm leading-7",
      price: "text-lg font-semibold tracking-tight",
      meta: "text-xs font-medium",
    },
    brand_story: {
      title: "text-lg font-black tracking-tight",
      subtitle: "text-sm leading-7",
      price: "text-xl font-black tracking-tight",
      meta: "text-xs font-bold uppercase tracking-[0.16em]",
    },
    mado: {
      title: "text-base font-semibold tracking-tight",
      subtitle: "text-xs leading-5",
      price: "text-base font-semibold tracking-tight",
      meta: "text-[11px] font-black uppercase tracking-[0.16em]",
    },
  };

  return map[template] || base;
}

const templateMap = {
  modern: {
    label: "Modern",
    header: "modern_cover",
    categories: "chips",
    items: "grid_cards",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-48",
    pad: "p-5",
    shadow: "shadow-[0_16px_50px_rgba(15,23,42,0.06)]",
    headline: "text-3xl sm:text-5xl",
    showStats: true,
    personality: "Clean ordering with a balanced menu grid.",
  },
  minimal: {
    label: "Minimal",
    header: "centered_elegant",
    categories: "compact_tabs",
    items: "minimal_rows",
    footer: "minimal",
    page: "py-4 sm:py-5",
    shell: "max-w-5xl",
    grid: "space-y-3",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-24 w-24",
    pad: "p-4",
    shadow: "shadow-sm",
    headline: "text-4xl sm:text-6xl",
    showStats: false,
    personality: "A quiet, editorial menu focused on text and clarity.",
  },
  cards: {
    label: "Cards",
    header: "split",
    categories: "image_cards",
    items: "visual_cards",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-64",
    pad: "p-5",
    shadow: "shadow-[0_22px_70px_rgba(15,23,42,0.10)]",
    headline: "text-3xl sm:text-5xl",
    showStats: false,
    personality: "Photo-first cards for visual menus.",
  },
  compact: {
    label: "Compact",
    header: "compact_top",
    categories: "compact_tabs",
    items: "compact_rows",
    footer: "minimal",
    page: "py-2.5 sm:py-3.5",
    shell: "max-w-6xl",
    grid: "space-y-1.5",
    radius: "rounded-[18px]",
    heroRadius: "rounded-[22px]",
    image: "h-16 w-16",
    pad: "p-2.5",
    shadow: "shadow-sm",
    headline: "text-2xl sm:text-[1.75rem]",
    showStats: false,
    personality: "Fast scanning for large menus and repeat orders.",
  },
  bold: {
    label: "Bold",
    header: "dark_hero",
    categories: "chips",
    items: "promo_cards",
    footer: "dark_panel",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3",
    radius: "rounded-[18px]",
    heroRadius: "rounded-[22px]",
    image: "h-56",
    pad: "p-6",
    shadow: "shadow-[0_24px_80px_rgba(15,23,42,0.14)]",
    headline: "text-5xl sm:text-7xl",
    showStats: false,
    personality: "High contrast, loud offers, and strong calls to action.",
  },
  elegant: {
    label: "Elegant",
    header: "centered_elegant",
    categories: "underline_tabs",
    items: "grouped_sections",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-6xl",
    grid: "space-y-10",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-44",
    pad: "p-5",
    shadow: "shadow-[0_20px_60px_rgba(15,23,42,0.08)]",
    headline: "text-4xl sm:text-6xl",
    showStats: false,
    personality: "Fine-dining sections with items grouped under each category.",
  },
  dark_premium: {
    label: "Dark Premium (Always Dark)",
    header: "dark_hero",
    categories: "dark_chips",
    items: "dark_grid",
    footer: "dark_panel",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-56",
    pad: "p-5",
    shadow: "shadow-[0_24px_80px_rgba(0,0,0,0.26)]",
    headline: "text-4xl sm:text-6xl",
    showStats: false,
    personality: "Cinematic dark menu with premium imagery.",
  },
  fast_food: {
    label: "Fast Food",
    header: "compact_top",
    categories: "quick_tabs",
    items: "horizontal_sections",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "space-y-8",
    radius: "rounded-[18px]",
    heroRadius: "rounded-[22px]",
    image: "h-40",
    pad: "p-4",
    shadow: "shadow-[0_16px_45px_rgba(15,23,42,0.08)]",
    headline: "text-4xl sm:text-6xl",
    showStats: false,
    personality: "Quick-order rows and horizontal category shelves.",
  },
  cafe: {
    label: "Cafe",
    header: "centered_elegant",
    categories: "chips",
    items: "accordion",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-6xl",
    grid: "space-y-4",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-32 w-32",
    pad: "p-5",
    shadow: "shadow-[0_16px_55px_rgba(15,23,42,0.07)]",
    headline: "text-4xl sm:text-5xl",
    showStats: false,
    personality: "Warm cafe accordion sections for relaxed browsing.",
  },
  brand_story: {
    label: "Brand Story",
    header: "split",
    categories: "editorial_chips",
    items: "story_sections",
    footer: "light_cards",
    page: "py-4 sm:py-6",
    shell: "max-w-7xl",
    grid: "space-y-8",
    radius: "rounded-2xl",
    heroRadius: "rounded-2xl",
    image: "h-72",
    pad: "p-5",
    shadow: "shadow-[0_24px_80px_rgba(15,23,42,0.10)]",
    headline: "text-4xl sm:text-6xl",
    showStats: false,
    personality: "A branded story-led menu with feature sections.",
  },
  mado: {
    label: "Mado",
    header: "mado_market",
    categories: "practical_tabs",
    items: "mado_market_list",
    footer: "light_cards",
    page: "py-0 sm:py-5",
    shell: "max-w-5xl",
    grid: "space-y-3",
    radius: "rounded-[22px]",
    heroRadius: "rounded-b-[30px] sm:rounded-2xl",
    image: "h-24 w-24",
    pad: "p-4",
    shadow: "shadow-[0_16px_45px_rgba(15,23,42,0.08)]",
    headline: "text-3xl sm:text-5xl",
    showStats: false,
    personality: "A mobile-first marketplace menu with strong restaurant identity.",
  },
};

export function getMenuTheme(settings = {}) {
  const rawTemplate =
    settings.menu_template ?? settings.menu_theme ?? settings.menu_theme_raw;
  const template = normalizeTemplate(rawTemplate);
  const config = templateMap[template];
  const displayLabel =
    MENU_TEMPLATES.find((entry) => entry.value === template)?.label ?? config.label;
  const style = normalizeStyle(settings.menu_style, template);
  const primaryColor = normalizeColor(settings.menu_primary_color, "#14B8A6");
  const accentColor = normalizeColor(settings.menu_accent_color, "#0D9488");
  const dark = style === "dark";
  const layout = layoutForTemplate(template);
  const typography = typographyForTemplate(template);

  const palette = dark
    ? {
        page: "#020617",
        surface: template === "dark_premium" ? "rgba(15,23,42,0.72)" : "#0f172a",
        elevated: template === "dark_premium" ? "rgba(30,41,59,0.55)" : "#111827",
        soft: template === "dark_premium" ? "rgba(51,65,85,0.45)" : "#1e293b",
        text: "#f8fafc",
        muted: "#94a3b8",
        border: template === "dark_premium" ? "rgba(148,163,184,0.18)" : "#253247",
        overlay: "linear-gradient(90deg, rgba(2,6,23,0.94), rgba(2,6,23,0.50))",
      }
    : {
        page:
          template === "cafe"
            ? "#F4EFE6"
            : ["minimal", "elegant"].includes(template)
              ? "#FBFAF7"
              : "#F8FAFC",
        surface: template === "cafe" ? "#FFFBF6" : "#ffffff",
        elevated: template === "cafe" ? "#FFFBF6" : "#ffffff",
        soft:
          template === "cafe"
            ? "#EDE6DC"
            : ["fast_food", "mado"].includes(template)
              ? alpha(accentColor, 0.12)
              : alpha(primaryColor, 0.10),
        text: "#0f172a",
        muted: template === "cafe" ? "#6b5f52" : "#64748b",
        border: template === "cafe" ? "#E5DDD0" : "#e2e8f0",
        overlay:
          template === "minimal"
            ? "linear-gradient(90deg, rgba(15,23,42,0.60), rgba(15,23,42,0.14))"
            : "linear-gradient(90deg, rgba(15,23,42,0.82), rgba(15,23,42,0.34))",
      };

  const chipBase =
    template === "compact"
      ? "inline-flex h-8 max-h-8 shrink-0 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-95"
      : "inline-flex h-10 max-h-10 shrink-0 items-center justify-center rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-95";

  const categoryInactive = (() => {
    if (layout.categoryTone === "ghost") {
      return {
        backgroundColor: "transparent",
        borderColor: palette.border,
        color: palette.muted,
      };
    }
    if (layout.categoryTone === "softDark") {
      return {
        backgroundColor: "rgba(255,255,255,0.06)",
        borderColor: palette.border,
        color: palette.muted,
      };
    }
    if (layout.categoryTone === "warm") {
      return {
        backgroundColor: "#F0E8DE",
        borderColor: palette.border,
        color: palette.muted,
      };
    }
    return {
      backgroundColor: palette.soft,
      borderColor: dark ? palette.border : alpha(primaryColor, 0.22),
      color: palette.text,
    };
  })();

  const categoryActive = {
    backgroundColor: layout.addVariant === "accent" && template === "cafe" ? accentColor : primaryColor,
    borderColor: layout.addVariant === "accent" && template === "cafe" ? accentColor : primaryColor,
    color: contrastOnSolid(
      layout.addVariant === "accent" && template === "cafe" ? accentColor : primaryColor
    ),
    boxShadow: "none",
  };

  const baseBtn =
    "inline-flex items-center justify-center rounded-xl text-sm font-semibold transition-all duration-150 hover:opacity-90 active:scale-95";

  const primaryFill =
    layout.addVariant === "accent" && template === "cafe"
      ? accentColor
      : ["bold", "fast_food"].includes(template)
        ? accentColor
        : primaryColor;

  const primaryBtn = {
    className: `${baseBtn} min-h-[44px] px-4 py-2 shadow-sm`,
    style: {
      backgroundColor: primaryFill,
      color: contrastOnSolid(primaryFill),
    },
  };

  if (dark && template === "dark_premium") {
    primaryBtn.className = `${baseBtn} min-h-[44px] border px-4 py-2 shadow-none`;
    primaryBtn.style = {
      backgroundColor: alpha(primaryColor, 0.22),
      borderColor: alpha(primaryColor, 0.38),
      color: palette.text,
    };
  }

  const softBtn = {
    className: `${baseBtn} min-h-[44px] border px-4 py-2`,
    style: {
      backgroundColor: palette.soft,
      borderColor: palette.border,
      color: palette.text,
    },
  };

  const ghostBtn = {
    className: `${baseBtn} min-h-[44px] border border-transparent px-4 py-2`,
    style: {
      backgroundColor: "transparent",
      borderColor: palette.border,
      color: palette.text,
    },
  };

  const addStandard = {
    className: `${baseBtn} min-h-[44px] px-4 py-2`,
    style: {
      backgroundColor: primaryFill,
      color: contrastOnSolid(primaryFill),
    },
    label: "Add",
  };

  const addIcon = {
    className: `${baseBtn} h-9 w-9 p-0 text-lg font-semibold`,
    style: {
      backgroundColor: primaryFill,
      color: contrastOnSolid(primaryFill),
    },
    label: "+",
  };

  const addIconFast = {
    className: `${baseBtn} h-10 w-10 rounded-xl p-0 text-xl font-black shadow-sm`,
    style: {
      backgroundColor: accentColor,
      color: contrastOnSolid(accentColor),
    },
    label: "+",
  };

  const addGhost = {
    className: `${baseBtn} min-h-[44px] border px-4 py-2`,
    style: {
      backgroundColor: "transparent",
      borderColor: palette.border,
      color: palette.text,
    },
    label: "Add",
  };

  const addSoftDark = {
    className: `${baseBtn} min-h-[44px] border px-4 py-2`,
    style: {
      backgroundColor: alpha(primaryColor, 0.2),
      borderColor: alpha(primaryColor, 0.35),
      color: palette.text,
    },
    label: "Add",
  };

  const addFloatingPlus = {
    className: `${baseBtn} absolute bottom-3 right-3 z-[2] h-11 w-11 rounded-full p-0 text-xl font-black shadow-lg`,
    style: {
      backgroundColor: primaryColor,
      color: contrastOnSolid(primaryColor),
    },
    label: "Add",
  };

  const addVariantMap = {
    primary: addStandard,
    primaryAccent: {
      ...addStandard,
      style: {
        backgroundColor: accentColor,
        color: contrastOnSolid(accentColor),
      },
    },
    accent: {
      ...addStandard,
      style: {
        backgroundColor: accentColor,
        color: contrastOnSolid(accentColor),
      },
    },
    ghost: addGhost,
    softDark: addSoftDark,
    icon: addIcon,
    iconFast: addIconFast,
    floatingPlus: { ...addFloatingPlus, label: "+" },
  };

  const addButton = addVariantMap[layout.addVariant] || addStandard;

  const cardClassName =
    layout.cardMode === "flat"
      ? `${config.radius} border shadow-none`
      : `${config.radius} ${config.shadow}`;

  const cardStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    ...(layout.cardMode === "glass" && dark
      ? {
          backgroundColor: "rgba(30,41,59,0.5)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }
      : {}),
    ...(layout.cardMode === "warm" && !dark
      ? {
          backgroundColor: "#FFFBF6",
        }
      : {}),
  };

  return {
    ...config,
    label: displayLabel,
    template,
    layout,
    footerMode: config.footer,
    style,
    primaryColor,
    accentColor,
    dark,
    palette,
    surface: {
      backgroundColor: palette.surface,
      borderColor: palette.border,
      color: palette.text,
    },
    typography,
    cartBar: {
      style: {
        background: dark
          ? `linear-gradient(135deg, ${palette.elevated}, ${alpha(primaryColor, 0.32)})`
          : `linear-gradient(135deg, ${primaryFill}, ${accentColor})`,
        borderColor: dark ? "rgba(255,255,255,0.14)" : alpha(primaryFill, 0.45),
        color: dark ? palette.text : contrastOnSolid(primaryFill),
        boxShadow: dark
          ? "0 18px 48px rgba(0,0,0,0.50)"
          : "0 18px 48px rgba(15,23,42,0.18)",
      },
      mutedStyle: {
        color: dark ? palette.muted : "rgba(255,255,255,0.78)",
      },
      priceStyle: {
        color: dark ? palette.text : contrastOnSolid(primaryFill),
      },
    },
    container: {
      className: `${config.page} ${dark ? "text-slate-50" : "text-slate-900"}`,
      style: { backgroundColor: palette.page, color: palette.text },
    },
    card: {
      className: cardClassName,
      style: cardStyle,
    },
    hero: {
      className: config.heroRadius,
      style: { backgroundColor: palette.surface, borderColor: palette.border },
      overlay: palette.overlay,
    },
    logo: {
      className:
        template === "elegant" || template === "cafe"
          ? "rounded-full"
          : config.radius,
      style: {
        backgroundColor: dark ? palette.elevated : template === "cafe" ? "#FFFBF6" : "#ffffff",
        borderColor: dark ? "rgba(255,255,255,0.2)" : palette.border,
      },
    },
    title: {
      className: dark ? "text-white" : "text-slate-900",
      style: { color: palette.text },
    },
    muted: { color: palette.muted },
    soft: { backgroundColor: palette.soft },
    buttons: {
      base: `${baseBtn} min-h-[44px] px-4 py-2 rounded-xl`,
      primary: primaryBtn,
      soft: softBtn,
      ghost: ghostBtn,
      add: addButton,
      categoryChipBase: chipBase,
    },
    /** @deprecated use theme.buttons.primary */
    button: {
      className: primaryBtn.className,
      style: primaryBtn.style,
    },
    controls: {
      chipClass: chipBase,
      addClass: addButton.className,
      heroPillClass: "h-8 max-h-8 px-3 text-[11px] font-semibold uppercase tracking-[0.16em]",
      cardImageClass:
        template === "mado"
          ? "h-24 w-24"
          : template === "compact"
            ? "h-16 w-16"
            : template === "minimal"
              ? "h-20 w-20"
              : config.image,
    },
    category: {
      chipBaseClass: chipBase,
      activeStyle: categoryActive,
      inactiveStyle: categoryInactive,
    },
    footer: {
      style: {
        background:
          config.footer === "dark_panel"
            ? `linear-gradient(135deg, #020617, ${alpha(primaryColor, 0.22)})`
            : palette.elevated,
        borderColor: config.footer === "dark_panel" ? "rgba(255,255,255,0.12)" : palette.border,
      },
      textStyle: {
        color: config.footer === "dark_panel" ? "#ffffff" : palette.text,
      },
      mutedStyle: {
        color: config.footer === "dark_panel" ? "rgba(255,255,255,0.68)" : palette.muted,
      },
      chipStyle: {
        backgroundColor: config.footer === "dark_panel" ? "rgba(255,255,255,0.08)" : palette.soft,
        borderColor: config.footer === "dark_panel" ? "rgba(255,255,255,0.12)" : palette.border,
        color: config.footer === "dark_panel" ? "#ffffff" : palette.text,
      },
    },
  };
}

