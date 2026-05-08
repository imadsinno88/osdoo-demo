import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppIcon from "../components/AppIcon";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import { getPublicPlans } from "../services/subscriptionService";

function resolveText(value, fallback) {
  const clean = String(value || "").trim();
  return clean || fallback;
}

function getSectionEnabled(branding, key, fallback = true) {
  const configured = Array.isArray(branding.homepage_sections)
    ? branding.homepage_sections.find((section) => section.key === key)
    : null;

  if (configured) {
    return configured.enabled !== false;
  }

  return fallback;
}

function getPublishedPages(branding) {
  return Array.isArray(branding.pages_config)
    ? branding.pages_config.filter((page) => page?.published !== false)
    : [];
}

function socialIconName(key) {
  return String(key || "").replace("_url", "");
}

function formatPlanPriceNeutral(plan) {
  const n = Number(plan?.price);
  if (Number.isNaN(n)) return "—";
  if (n === 0) return "Free";
  const amount = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  const days = Number(plan?.duration_days || 0);
  return days > 0 ? `${amount} / ${days} days` : amount;
}

function featureLabel(key, value) {
  const cleanKey = String(key || "").trim();

  if (cleanKey === "stories" && value) return "Stories";
  if (cleanKey === "analytics" && value) return "Analytics";
  if (cleanKey === "custom_branding" && value) return "Custom Branding";
  if (cleanKey === "max_items") return `Up to ${value} items`;
  if (cleanKey === "max_categories") return `Up to ${value} categories`;
  if (cleanKey === "max_users") return `Up to ${value} users`;

  if (typeof value === "boolean") {
    return value
      ? cleanKey
          .split("_")
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ")
      : null;
  }

  return `${cleanKey
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")}: ${value}`;
}

function featureHighlights(features) {
  if (!features || typeof features !== "object") return [];
  return Object.entries(features)
    .map(([key, value]) => featureLabel(key, value))
    .filter(Boolean)
    .slice(0, 5);
}

function BrandMark({
  platformName,
  platformLogo,
  showBrandLogo,
  showBrandText,
  className = "",
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {showBrandLogo ? (
        <img
          src={platformLogo}
          alt={`${platformName} logo`}
          className="h-9 w-9 rounded-xl object-contain"
        />
      ) : null}
      {showBrandText ? (
        <p className="text-sm font-black text-slate-900">{platformName}</p>
      ) : null}
    </div>
  );
}

function TrustBadge({ label }) {
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600 shadow-sm sm:px-3 sm:text-[11px] sm:tracking-[0.14em]">
      {label}
    </span>
  );
}

function MarketplaceCard({ title, description, icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
        <AppIcon name={icon} className="h-5 w-5" />
      </div>
      <h3 className="text-lg font-black text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
      <Link
        to="/discover"
        className="mt-4 inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-50"
      >
        Browse
      </Link>
    </div>
  );
}

function FlowCard({ icon, step, title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 sm:mb-4 sm:h-10 sm:w-10 sm:rounded-2xl">
        <AppIcon name={icon} className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
        {step}
      </p>
      <h3 className="mt-1.5 text-base font-black text-slate-900 sm:mt-2 sm:text-lg">
        {title}
      </h3>
      <p className="mt-1.5 text-sm leading-5 text-slate-500 sm:mt-2 sm:leading-6">
        {description}
      </p>
    </div>
  );
}

function CapabilityCard({ title, description, icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_20px_60px_rgba(15,23,42,0.10)]">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
        <AppIcon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="text-xl font-black text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

function HeroActions() {
  return (
    <div className="mt-5 flex flex-col gap-2 sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-3">
      <Link
        to="/discover"
        className="btn-primary inline-flex h-12 min-h-[3rem] items-center justify-center rounded-xl px-6 text-sm font-semibold shadow-md transition hover:-translate-y-0.5"
      >
        Browse &amp; order
      </Link>
      <Link
        to="/register"
        className="inline-flex h-12 min-h-[3rem] items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-6 text-sm font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300"
      >
        Start your business
      </Link>
    </div>
  );
}

function DashboardPreviewCard({ platformName, primaryColor, secondaryColor }) {
  return (
    <div
      className="relative rounded-2xl border border-slate-200 p-3 shadow-[0_26px_65px_rgba(15,23,42,0.14)] transition sm:p-5 lg:scale-[1.04] lg:-rotate-[0.7deg]"
      style={{
        background: `linear-gradient(135deg, ${primaryColor}18, #ffffff 52%, ${secondaryColor}10)`,
      }}
    >
      <span
        className="absolute -right-3 -top-3 hidden rounded-full border border-white/70 bg-white/95 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] shadow-[0_10px_30px_rgba(15,23,42,0.14)] sm:inline-flex"
        style={{ color: primaryColor }}
      >
        Live orders
      </span>
      <span className="absolute -bottom-3 left-5 hidden rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-slate-600 shadow-[0_8px_24px_rgba(15,23,42,0.10)] sm:inline-flex">
        Real-time sync
      </span>

      <div className="rounded-2xl border border-white bg-white p-3.5 shadow-[0_18px_45px_rgba(15,23,42,0.10)] sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
              Dashboard Preview
            </p>
            <h2 className="mt-1.5 text-[1.03rem] font-black leading-tight text-slate-900 sm:mt-2 sm:text-[1.5rem]">
              <span className="sm:hidden">Marketplace + Overview</span>
              <span className="hidden sm:inline">
                Marketplace + Business Overview
              </span>
            </h2>
          </div>
          <div
            className="rounded-xl px-2.5 py-1.5 text-[11px] font-bold sm:rounded-2xl sm:px-3 sm:py-2 sm:text-xs"
            style={{
              backgroundColor: `${primaryColor}14`,
              color: primaryColor,
            }}
          >
            {platformName}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:mt-6 sm:gap-3.5">
          {[
            ["Orders", "Live"],
            ["Plans", "Active"],
            ["Status", "Synced"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-2.5 sm:rounded-2xl sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 sm:text-xs sm:tracking-[0.18em]">
                {label}
              </p>
              <p
                className="mt-1 text-sm font-black leading-tight text-slate-900 sm:mt-2 sm:text-2xl"
                style={label === "Status" ? { color: primaryColor } : undefined}
              >
                {value}
              </p>
            </div>
          ))}
          <div className="rounded-xl bg-slate-50 p-2.5 sm:rounded-2xl sm:p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 sm:text-xs sm:tracking-[0.18em]">
              Fulfillment
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {["Pickup", "Delivery", "Dine-in"].map((mode) => (
                <span
                  key={mode}
                  className="inline-flex items-center rounded-full bg-white px-2 py-1 text-[10px] font-bold text-slate-700"
                >
                  {mode}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HomepageHero({
  variant,
  heroTitle,
  mobileHeroTitle,
  heroSubtitle,
  primaryColor,
  secondaryColor,
  platformName,
}) {
  const textBlock = (
    <div className="max-w-3xl">
      <div className="mb-3 flex flex-wrap gap-1.5 sm:mb-5 sm:gap-2">
        <TrustBadge label="No app required" />
        <TrustBadge label="Real-time orders" />
        <TrustBadge label="Multi-store support" />
      </div>

      <h1 className="hidden text-[2.2rem] font-black leading-[1.05] tracking-tight text-slate-900 sm:block sm:text-5xl lg:text-[3.6rem]">
        {heroTitle}
      </h1>
      <h1 className="text-[1.75rem] font-black leading-[1.08] tracking-tight text-slate-900 sm:hidden">
        {mobileHeroTitle}
      </h1>

      <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:mt-6 sm:text-lg sm:leading-8">
        {heroSubtitle}
      </p>

      <HeroActions />

      <p className="mt-4 text-xs font-semibold text-slate-500 sm:mt-5 sm:text-sm">
        Built for restaurants, grocery markets, and local stores
      </p>
    </div>
  );

  const centeredTextBlock = (
    <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
      <div className="mb-3 flex flex-wrap justify-center gap-1.5 sm:mb-5 sm:gap-2">
        <TrustBadge label="No app required" />
        <TrustBadge label="Real-time orders" />
        <TrustBadge label="Multi-store support" />
      </div>

      <h1 className="hidden text-[2.2rem] font-black leading-[1.05] tracking-tight text-slate-900 sm:block sm:text-5xl lg:text-[3.6rem]">
        {heroTitle}
      </h1>
      <h1 className="text-[1.75rem] font-black leading-[1.08] tracking-tight text-slate-900 sm:hidden">
        {mobileHeroTitle}
      </h1>

      <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600 sm:mt-6 sm:text-lg sm:leading-8">
        {heroSubtitle}
      </p>

      <HeroActions />

      <p className="mt-4 text-xs font-semibold text-slate-500 sm:mt-5 sm:text-sm">
        Built for restaurants, grocery markets, and local stores
      </p>
    </div>
  );

  const previewBlock = (
    <div className="lg:pt-2">
      <DashboardPreviewCard
        platformName={platformName}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
      />
    </div>
  );

  if (variant === "B") {
    return (
      <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_28px_95px_rgba(15,23,42,0.12)] sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[0.98fr_1.02fr] lg:items-center lg:gap-10">
          {previewBlock}
          {textBlock}
        </div>
      </div>
    );
  }

  if (variant === "C") {
    return (
      <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_28px_95px_rgba(15,23,42,0.12)] sm:p-8 lg:p-10">
        {centeredTextBlock}
        <div className="mx-auto mt-8 max-w-3xl lg:mt-10">{previewBlock}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_28px_95px_rgba(15,23,42,0.12)] sm:p-8 lg:p-10">
      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-10">
        {textBlock}
        {previewBlock}
      </div>
    </div>
  );
}

function PlanCard({ plan, tier, highlighted, primaryColor }) {
  const features = featureHighlights(plan?.features);
  return (
    <div
      className={`rounded-2xl border bg-white p-6 shadow-sm transition sm:p-7 ${
        highlighted
          ? "border-red-300 ring-2 ring-red-300/60 shadow-[0_24px_70px_rgba(239,68,68,0.16)]"
          : "border-slate-200 hover:-translate-y-0.5 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)]"
      }`}
      style={highlighted ? { borderColor: primaryColor } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
            {tier}
          </p>
          <h3 className="mt-2 text-xl font-black text-slate-900">
            {plan?.name || tier}
          </h3>
        </div>
        {highlighted ? (
          <span
            className="rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white"
            style={{ backgroundColor: primaryColor }}
          >
            Recommended
          </span>
        ) : null}
      </div>

      <p className="mt-5 text-4xl font-black leading-none text-slate-900 tabular-nums">
        {formatPlanPriceNeutral(plan)}
      </p>
      <p className="mt-1 text-xs font-semibold text-slate-400">
        For business owners only
      </p>

      <ul className="mt-6 space-y-3">
        {(features.length ? features : ["Core owner dashboard access"]).map(
          (feature, idx) => (
            <li
              key={`${plan?.id || tier}-${idx}-${feature}`}
              className="flex items-start gap-3 text-sm leading-6 text-slate-600"
            >
              <span
                className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black"
                style={{ backgroundColor: `${primaryColor}16`, color: primaryColor }}
              >
                <AppIcon name="check" className="h-3 w-3" />
              </span>
              <span>{feature}</span>
            </li>
          )
        )}
      </ul>

      <Link
        to="/register"
        className={`mt-7 inline-flex w-full items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold transition ${
          highlighted
            ? "text-white shadow-[0_16px_35px_rgba(239,68,68,0.22)] hover:-translate-y-0.5"
            : "border border-slate-200 bg-white text-slate-900 shadow-sm hover:-translate-y-0.5"
        }`}
        style={highlighted ? { backgroundColor: primaryColor } : undefined}
      >
        Start your business
      </Link>
    </div>
  );
}

export default function HomePage() {
  const [publicPlans, setPublicPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const {
    branding,
    platformName,
    platformLogo,
    showBrandLogo,
    showBrandText,
    primaryColor,
    secondaryColor,
    socialLinks,
  } = usePlatformBranding();

  useEffect(() => {
    let alive = true;

    getPublicPlans()
      .then((plans) => {
        if (!alive) return;
        setPublicPlans(Array.isArray(plans) ? plans : []);
      })
      .catch((err) => {
        console.warn("Failed to load public plans:", err);
        if (alive) setPublicPlans([]);
      })
      .finally(() => {
        if (alive) setPlansLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const defaultHeroTitle = "Order anything locally — or run your own business";
  const heroTitle = resolveText(
    branding.hero_title,
    defaultHeroTitle
  );
  const mobileHeroTitle =
    heroTitle === defaultHeroTitle
      ? "Order locally. Run your business."
      : heroTitle;
  const heroSubtitle = resolveText(
    branding.hero_subtitle,
    "Browse restaurants, groceries, and stores in seconds. Or launch your own and manage everything from one dashboard."
  );
  const footerText = resolveText(
    branding.footer_text,
    "Marketplace ordering and business SaaS platform"
  );
  const homepageVariant = ["A", "B", "C"].includes(branding.homepage_variant)
    ? branding.homepage_variant
    : "A";

  const publishedPages = getPublishedPages(branding);

  const showHero = getSectionEnabled(branding, "hero", true);
  const showFeatures = getSectionEnabled(
    branding,
    "features",
    branding.show_features_section
  );
  const showMarketplace = getSectionEnabled(
    branding,
    "restaurants",
    branding.show_restaurants_section
  );
  const showPricing = getSectionEnabled(
    branding,
    "pricing",
    branding.show_pricing_section
  );
  const showCta = getSectionEnabled(branding, "cta", true);
  const showFooter =
    branding.show_footer !== false &&
    getSectionEnabled(branding, "footer", true);

  const displayedPlans = useMemo(() => publicPlans.slice(0, 3), [publicPlans]);
  const tierLabels = ["Trial", "Plus", "Pro"];

  return (
    <CustomerMobileShell showTopBar={false} className="!bg-[#F8FAFC] md:!pb-0">
      <header className="border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between gap-3 ${
            branding.header_logo_position === "center"
              ? "text-center sm:flex-col"
              : ""
          }`}
        >
          <BrandMark
            platformName={platformName}
            platformLogo={platformLogo}
            showBrandLogo={showBrandLogo}
            showBrandText={showBrandText}
            className={
              branding.header_logo_position === "center" ? "justify-center" : ""
            }
          />
          <nav className="flex items-center gap-3 text-sm font-bold text-slate-600">
            {branding.show_footer_links !== false ? (
              <div className="hidden items-center gap-3 md:flex">
                {publishedPages.map((page) => (
                  <Link
                    key={page.slug}
                    to={`/${page.slug}`}
                    className="hover:text-slate-900"
                  >
                    {page.title}
                  </Link>
                ))}
              </div>
            ) : null}
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-slate-800"
            >
              Business login
            </Link>
          </nav>
        </div>
      </header>

      {showHero ? (
        <section
          className="overflow-x-hidden px-4 pb-4 pt-3 sm:pb-12 sm:pt-9"
          style={{
            background: `radial-gradient(circle at top left, ${primaryColor}14, transparent 35%), radial-gradient(circle at top right, ${secondaryColor}10, transparent 32%)`,
          }}
        >
          <HomepageHero
            variant={homepageVariant}
            heroTitle={heroTitle}
            mobileHeroTitle={mobileHeroTitle}
            heroSubtitle={heroSubtitle}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            platformName={platformName}
          />
        </section>
      ) : null}

      {showHero ? (
        <section className="border-b border-slate-100 bg-[#f8fafc] px-4 py-3 sm:py-6">
          <div className="mx-auto grid max-w-7xl gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-teal-700">
                For customers
              </p>
              <h2 className="mt-2 text-lg font-black text-slate-900 sm:text-xl">
                Browse restaurants &amp; order easily
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Discover nearby menus, save your details, and checkout in minutes.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <TrustBadge label="Fast checkout" />
                <TrustBadge label="Order tracking" />
              </div>
              <Link
                to="/discover"
                className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)] sm:w-auto"
              >
                Go to Discover
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                For businesses
              </p>
              <h2 className="mt-2 text-lg font-black text-slate-900 sm:text-xl">
                Run your store on one dashboard
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Manage orders, catalog, and growth with the same platform.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <TrustBadge label="Real-time orders" />
                <TrustBadge label="Multi-store support" />
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                <Link
                  to="/register"
                  className="btn-primary inline-flex h-12 flex-1 items-center justify-center rounded-xl px-5 text-sm font-semibold shadow-md transition"
                >
                  Create account
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {showMarketplace ? (
        <section className="px-4 py-9 sm:py-11">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-3xl">
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: primaryColor }}
              >
                Marketplace
              </p>
              <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                Explore everything around you
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
                Discover local businesses, order quickly, and keep your options open
                across food, groceries, and retail.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              <MarketplaceCard
                icon="menu"
                title="Restaurants"
                description="Browse menus, customize items, and place orders for pickup, delivery, or dine-in."
              />
              <MarketplaceCard
                icon="store"
                title="Grocery / Markets"
                description="Get essentials from local markets with a simple storefront-style ordering flow."
              />
              <MarketplaceCard
                icon="receipt"
                title="Retail Stores"
                description="Shop products from neighborhood stores with fast cart and checkout steps."
              />
              <MarketplaceCard
                icon="chart"
                title="Hybrid Businesses"
                description="Order from businesses that combine food and retail in one connected storefront."
              />
            </div>
          </div>
        </section>
      ) : null}

      {showFeatures ? (
        <>
          <section className="px-4 py-9 sm:py-11">
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 max-w-3xl">
                <p
                  className="text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: primaryColor }}
                >
                  Customer Flow
                </p>
                <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                  How it works
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <FlowCard
                  icon="menu"
                  step="Step 1"
                  title="Browse"
                  description="Explore local restaurants, grocery markets, and stores from Discover."
                />
                <FlowCard
                  icon="receipt"
                  step="Step 2"
                  title="Order"
                  description="Select items, customize where needed, and complete checkout in minutes."
                />
                <FlowCard
                  icon="check"
                  step="Step 3"
                  title="Track & Receive"
                  description="Follow live status updates and receive your order by pickup, delivery, or dine-in."
                />
              </div>
            </div>
          </section>

          <section className="px-4 py-9 sm:py-11">
            <div
              className="mx-auto max-w-7xl rounded-2xl border border-slate-200 p-6 shadow-sm sm:p-8"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}0d, #ffffff 48%, ${secondaryColor}0b)`,
              }}
            >
              <div className="mb-8 max-w-3xl">
                <p
                  className="text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: secondaryColor }}
                >
                  Business Flow
                </p>
                <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                  Run your business with {platformName}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <FlowCard
                  icon="store"
                  step="Step 1"
                  title="Create business"
                  description="Register and set up your business profile, branding, and operating basics."
                />
                <FlowCard
                  icon="menu"
                  step="Step 2"
                  title="Add menu / products"
                  description="Publish categories, products, modifiers, and availability from the owner dashboard."
                />
                <FlowCard
                  icon="chart"
                  step="Step 3"
                  title="Receive & manage orders"
                  description="Run operations with live orders, payment status visibility, and team workflows."
                />
              </div>
            </div>
          </section>

          <section className="px-4 py-9 sm:py-11">
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 max-w-3xl">
                <p
                  className="text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: primaryColor }}
                >
                  Capabilities
                </p>
                <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                  Built for real local commerce
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
                <CapabilityCard
                  icon="menu"
                  title="QR Menu + Storefront"
                  description="Serve menu or catalog browsing from one branded business page."
                />
                <CapabilityCard
                  icon="receipt"
                  title="Ordering + Fulfillment"
                  description="Handle pickup, delivery, and dine-in flows with clean status progression."
                />
                <CapabilityCard
                  icon="credit-card"
                  title="Payments + POS"
                  description="Support payment workflows and point-of-sale operations in one system."
                />
                <CapabilityCard
                  icon="chart"
                  title="Growth + Platform Control"
                  description="Operate campaigns, stories, plans, and multi-role platform management."
                />
              </div>
            </div>
          </section>

          <section className="px-4 py-4 sm:py-6">
            <div className="mx-auto max-w-7xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-black text-slate-900">Built for real businesses</p>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600">
                    Restaurants, stores, and hybrid businesses supported
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600">
                    Real-time order lifecycle
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600">
                    Multi-role system (Owner / Driver / Admin)
                  </span>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}

      {showPricing ? (
        <section id="plans" className="px-4 py-9 sm:py-11">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-3xl">
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: primaryColor }}
              >
                Plans
              </p>
              <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                Plans for business owners
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
                For business owners only. Customers can order directly without any
                plan purchase.
              </p>
            </div>

            {plansLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-slate-500 shadow-sm">
                Loading plans...
              </div>
            ) : displayedPlans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
                <h3 className="text-xl font-black text-slate-900">
                  Plans are being prepared
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
                  Published owner plans will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {displayedPlans.map((plan, index) => (
                  <PlanCard
                    key={plan.id || `${tierLabels[index] || "Plan"}-${index}`}
                    plan={plan}
                    tier={tierLabels[index] || "Plan"}
                    highlighted={index === 1}
                    primaryColor={primaryColor}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {showCta ? (
        <section className="px-4 pb-14 pt-10 sm:pb-16">
          <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:px-10">
            <p
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: primaryColor }}
            >
              Get Started
            </p>
            <h2 className="mt-3 text-3xl font-black text-slate-900 sm:text-4xl">
              Start ordering or launch your business today
            </h2>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/discover"
                className="inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5"
                style={{ backgroundColor: primaryColor }}
              >
                Browse Discover
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                style={{ borderColor: `${primaryColor}66`, color: secondaryColor }}
              >
                Start your business
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {showFooter ? (
        <footer className="border-t border-slate-200 bg-white px-4 pb-24 pt-8 md:pb-10">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <BrandMark
                platformName={platformName}
                platformLogo={platformLogo}
                showBrandLogo={showBrandLogo}
                showBrandText={showBrandText}
                className="justify-start"
              />
              <p className="mt-2 text-sm text-slate-500">{footerText}</p>

              {socialLinks.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {socialLinks.map((link) => (
                    <a
                      key={link.key}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50"
                      aria-label={link.label}
                    >
                      <AppIcon name={socialIconName(link.key)} className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                For Customers
              </p>
              <div className="mt-3 space-y-2">
                <Link to="/discover" className="block text-sm font-semibold text-slate-600 hover:text-slate-900">
                  Discover
                </Link>
                <Link
                  to="/track"
                  className="block text-sm font-semibold text-slate-600 hover:text-slate-900"
                >
                  Track Order
                </Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                For Businesses
              </p>
              <div className="mt-3 space-y-2">
                <Link to="/register" className="block text-sm font-semibold text-slate-600 hover:text-slate-900">
                  Start business
                </Link>
                <a href="#plans" className="block text-sm font-semibold text-slate-600 hover:text-slate-900">
                  Plans
                </a>
              </div>
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                Legal
              </p>
              <div className="mt-3 space-y-2">
                <Link to="/privacy" className="block text-sm font-semibold text-slate-600 hover:text-slate-900">
                  Privacy
                </Link>
                <Link to="/terms" className="block text-sm font-semibold text-slate-600 hover:text-slate-900">
                  Terms
                </Link>
                {branding.show_footer_links !== false
                  ? publishedPages
                      .filter(
                        (page) =>
                          page.slug !== "privacy" &&
                          page.slug !== "terms"
                      )
                      .slice(0, 2)
                      .map((page) => (
                        <Link
                          key={page.slug}
                          to={`/${page.slug}`}
                          className="block text-sm font-semibold text-slate-600 hover:text-slate-900"
                        >
                          {page.title}
                        </Link>
                      ))
                  : null}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-8 max-w-7xl border-t border-slate-200 pt-4 text-xs text-slate-400">
            © 2026 {platformName}. All rights reserved.
          </div>
        </footer>
      ) : null}
    </CustomerMobileShell>
  );
}
