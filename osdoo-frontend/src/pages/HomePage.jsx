import { Link } from "react-router-dom";
import AppIcon from "../components/AppIcon";
import { PLANS } from "../constants/plansCatalog";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

function FeatureCard({ title, description, icon, primaryColor }) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] transition hover:-translate-y-1 hover:shadow-[0_20px_60px_rgba(15,23,42,0.10)]">
      <div
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: `${primaryColor}14`, color: primaryColor }}
      >
        <AppIcon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="text-xl font-black text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

function StepCard({ number, title, description, primaryColor }) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
      <div
        className="inline-flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-black"
        style={{ backgroundColor: `${primaryColor}14`, color: primaryColor }}
      >
        {number}
      </div>
      <h3 className="mt-4 text-xl font-black text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

function StatCard({ value, label }) {
  return (
    <div className="rounded-[24px] border border-slate-200 bg-white px-5 py-4 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
      <p className="text-2xl font-black text-slate-900 sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
    </div>
  );
}

function formatPlanMonthlyPrice(monthlyPrice) {
  const n = Number(monthlyPrice);
  if (Number.isNaN(n)) return "—";
  if (n === 0) return "Free";
  return `$${n}/mo`;
}

function planToneAccentClass(tone) {
  if (tone === "cyan") return "border-t-[3px] border-t-cyan-400";
  if (tone === "violet") return "border-t-[3px] border-t-violet-400";
  return "border-t-[3px] border-t-slate-300";
}

function PricingPlanCard({ plan, highlighted, primaryColor }) {
  const showBadge = Boolean(plan.badgeLabel);
  const contentTopClass = showBadge || highlighted ? "mt-3" : "";

  return (
    <div
      className={`relative flex h-full flex-col rounded-[28px] border bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] transition sm:p-7 ${
        highlighted
          ? "z-[1] border-teal-300 ring-2 ring-teal-400/50 shadow-[0_24px_70px_rgba(20,184,166,0.18)] sm:-translate-y-1 sm:scale-[1.02]"
          : `border-slate-200 ${planToneAccentClass(plan.tone)} hover:-translate-y-0.5 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)]`
      }`}
      style={
        highlighted
          ? {
              borderColor: primaryColor,
              boxShadow: `0 24px 70px ${primaryColor}24`,
            }
          : undefined
      }
    >
      {showBadge ? (
        <div
          className="absolute -top-3 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-white shadow-[0_10px_24px_rgba(20,184,166,0.35)]"
          style={{ backgroundColor: primaryColor }}
        >
          {plan.badgeLabel}
        </div>
      ) : null}

      <div className={contentTopClass}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
          {plan.label}
        </p>
        <p className="mt-3 text-4xl font-black text-slate-900 sm:text-[2.65rem] sm:leading-none">
          {formatPlanMonthlyPrice(plan.monthlyPrice)}
        </p>
        {Number(plan.monthlyPrice) > 0 ? (
          <p className="mt-1 text-xs font-semibold text-slate-400">
            Billed monthly · cancel anytime
          </p>
        ) : (
          <p className="mt-1 text-xs font-semibold text-slate-400">
            Start at no monthly cost
          </p>
        )}
        {plan.shortDescription ? (
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {plan.shortDescription}
          </p>
        ) : null}
      </div>

      <ul className="mt-6 flex-1 space-y-3">
        {plan.features.map((feature, idx) => (
          <li
            key={`${plan.id}-${idx}-${feature}`}
            className="flex gap-3 text-sm leading-6 text-slate-600"
          >
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black"
            style={{
              backgroundColor: highlighted ? `${primaryColor}18` : "#f1f5f9",
              color: highlighted ? primaryColor : "#475569",
            }}
          >
            <AppIcon name="check" className="h-3 w-3" />
          </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <Link
        to="/register"
        className={`mt-8 inline-flex w-full items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold transition ${
          highlighted
            ? "text-white shadow-[0_16px_35px_rgba(20,184,166,0.22)] hover:-translate-y-0.5"
            : "border border-slate-200 bg-white text-slate-900 shadow-sm hover:-translate-y-0.5"
        }`}
        style={
          highlighted
            ? { backgroundColor: primaryColor }
            : { borderColor: "#e2e8f0" }
        }
      >
        Get started
      </Link>
    </div>
  );
}

const highlightedPlanId =
  PLANS.find((p) => p.recommended)?.id ??
  PLANS.find((p) => p.id === "pro")?.id ??
  PLANS[0]?.id;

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

export default function HomePage() {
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

  const heroTitle = resolveText(
    branding.hero_title,
    `Run modern restaurant ordering with ${platformName}`
  );
  const heroSubtitle = resolveText(
    branding.hero_subtitle,
    "Give every restaurant a branded digital menu, smoother ordering flow, real-time dashboard control, and a cleaner customer experience — all from one premium platform."
  );
  const heroCtaText = resolveText(
    branding.hero_cta_text,
    "Start your restaurant"
  );
  const heroCtaSecondary = resolveText(
    branding.hero_cta_secondary,
    "Browse restaurants"
  );
  const footerText = resolveText(
    branding.footer_text,
    "Premium QR Menu & Ordering Platform"
  );
  const publishedPages = getPublishedPages(branding);
  const showHero = getSectionEnabled(branding, "hero", true);
  const showFeatures = getSectionEnabled(
    branding,
    "features",
    branding.show_features_section
  );
  const showRestaurants = getSectionEnabled(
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
  const showFooter = branding.show_footer !== false && getSectionEnabled(branding, "footer", true);
  const variant = ["A", "B", "C"].includes(branding.homepage_variant)
    ? branding.homepage_variant
    : "A";

  const heroGridClass =
    variant === "C"
      ? "grid grid-cols-1 gap-8"
      : variant === "B"
        ? "grid grid-cols-1 gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:items-center"
        : "grid grid-cols-1 gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-center";
  const copyClass =
    variant === "C"
      ? "mx-auto max-w-4xl text-center"
      : variant === "B"
        ? "max-w-3xl lg:order-2"
        : "max-w-3xl";
  const previewClass =
    variant === "C" ? "mx-auto w-full max-w-3xl" : variant === "B" ? "lg:order-1" : "";
  const statGridClass =
    variant === "C"
      ? "mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3"
      : "mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3";
  const ctaClass =
    variant === "C"
      ? "mt-8 flex flex-col justify-center gap-3 sm:flex-row"
      : "mt-8 flex flex-col gap-3 sm:flex-row";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <div
          className={`mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
            branding.header_logo_position === "center" ? "text-center sm:flex-col" : ""
          }`}
        >
          <BrandMark
            platformName={platformName}
            platformLogo={platformLogo}
            showBrandLogo={showBrandLogo}
            showBrandText={showBrandText}
            className={branding.header_logo_position === "center" ? "justify-center" : ""}
          />
          <nav className="flex flex-wrap items-center justify-center gap-3 text-sm font-bold text-slate-600 sm:justify-end">
            {branding.show_footer_links !== false
              ? publishedPages.map((page) => (
                  <Link key={page.slug} to={`/${page.slug}`} className="hover:text-slate-900">
                    {page.title}
                  </Link>
                ))
              : null}
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 px-3 py-2 text-slate-800"
            >
              Login
            </Link>
          </nav>
        </div>
      </header>

      {showHero ? (
      <section className="px-4 pb-8 pt-6 sm:pb-10 sm:pt-8">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-[36px] border border-slate-200 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8 lg:p-10">
            <div className={heroGridClass}>
              <div className={copyClass}>
                <div className={`mb-4 flex flex-wrap gap-2 ${variant === "C" ? "justify-center" : ""}`}>
                  <span
                    className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Multi-Restaurant SaaS
                  </span>
                  <span
                    className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em]"
                    style={{
                      backgroundColor: `${secondaryColor}12`,
                      color: secondaryColor,
                    }}
                  >
                    QR Menu & Ordering
                  </span>
                </div>

                <h1 className="text-4xl font-black leading-tight text-slate-900 sm:text-5xl lg:text-6xl">
                  {heroTitle}
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-8 text-slate-500 sm:text-lg">
                  {heroSubtitle}
                </p>

                <div className={ctaClass}>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {heroCtaText}
                  </Link>

                  <Link
                    to="/restaurants"
                    className="inline-flex items-center justify-center rounded-2xl border bg-white px-6 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                    style={{ borderColor: `${primaryColor}66`, color: secondaryColor }}
                  >
                    {heroCtaSecondary}
                  </Link>
                </div>

                <div className={statGridClass}>
                  <StatCard value="Live" label="Menu Experience" />
                  <StatCard value="Fast" label="Order Flow" />
                  <StatCard value="Smart" label="Dashboard Control" />
                </div>
              </div>

              <div className={previewClass}>
                <div
                  className="rounded-[32px] border border-slate-200 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)]"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor}18, #ffffff 52%, ${secondaryColor}10)`,
                  }}
                >
                  <div className="rounded-[26px] border border-white bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                          Dashboard Preview
                        </p>
                        <h2 className="mt-2 text-xl font-black text-slate-900">
                          Restaurant Overview
                        </h2>
                      </div>

                      <div
                        className="rounded-2xl px-3 py-2 text-xs font-bold"
                        style={{
                          backgroundColor: `${primaryColor}14`,
                          color: primaryColor,
                        }}
                      >
                        {platformName}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      {[
                        ["Orders", "128"],
                        ["Revenue", "$2.4K"],
                        ["Menu Items", "42"],
                        ["Status", "Live"],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-2xl bg-slate-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                            {label}
                          </p>
                          <p
                            className="mt-2 text-2xl font-black text-slate-900"
                            style={label === "Status" ? { color: primaryColor } : undefined}
                          >
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div
                      className="mt-4 rounded-2xl p-4"
                      style={{
                        background: `linear-gradient(90deg, ${primaryColor}12, ${secondaryColor}0f)`,
                      }}
                    >
                      <p className="text-sm font-bold text-slate-800">
                        Built for restaurants that want cleaner customer flow,
                        stronger branding, and better control every day.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {showRestaurants ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
                <p className="text-sm font-black text-slate-900">
                  Premium public ordering flow
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  Modern menu, checkout, success, and tracking experience.
                </p>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
                <p className="text-sm font-black text-slate-900">
                  Operational dashboard control
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  Manage orders, items, categories, and settings from one place.
                </p>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
                <p className="text-sm font-black text-slate-900">
                  Multi-restaurant SaaS ready
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  Built with a real structure for scaling beyond one restaurant.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </section>
      ) : null}

      {showFeatures ? (
        <section className="px-4 py-8 sm:py-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-3xl">
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: primaryColor }}
              >
                Core Features
              </p>
              <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                Everything needed for a modern restaurant system
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
                {platformName} combines digital menus, customer ordering, live
                operations, and restaurant dashboard management into one connected
                platform.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              <FeatureCard
                icon="menu"
                title="Live Public Menus"
                description="Show categories and items in a customer-friendly menu that feels modern and easy to browse."
                primaryColor={primaryColor}
              />
              <FeatureCard
                icon="receipt"
                title="Smart Checkout"
                description="Guide customers through a cleaner order flow from cart to order confirmation."
                primaryColor={primaryColor}
              />
              <FeatureCard
                icon="store"
                title="Order Tracking"
                description="Give customers a dedicated tracking page and let restaurants manage statuses clearly."
                primaryColor={primaryColor}
              />
              <FeatureCard
                icon="chart"
                title="Dashboard Control"
                description="Manage items, categories, settings, and orders from a premium restaurant dashboard."
                primaryColor={primaryColor}
              />
            </div>
          </div>
        </section>
      ) : null}

      {showPricing ? (
        <section className="px-4 py-8 sm:py-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-3xl">
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: primaryColor }}
              >
                Simple pricing
              </p>
              <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
                Plans that scale with your restaurant
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
                Transparent tiers with the same platform quality {platformName} is
                known for—pick the level that matches how you operate today.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 pt-2 md:grid-cols-3">
              {PLANS.map((plan) => (
                <PricingPlanCard
                  key={plan.id}
                  plan={plan}
                  highlighted={plan.id === highlightedPlanId}
                  primaryColor={primaryColor}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {showFeatures ? (
      <>
      <section className="px-4 py-8 sm:py-10">
        <div className="mx-auto max-w-7xl rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_16px_50px_rgba(15,23,42,0.05)] sm:p-8">
          <div className="mb-8 max-w-3xl">
            <p
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: secondaryColor }}
            >
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">
              A smoother customer journey
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
              From restaurant discovery to menu browsing to live order tracking,
              {platformName} keeps the whole flow simple and modern.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <StepCard
              number="01"
              title="Create your restaurant setup"
              description="Add your menu, categories, pricing, and brand details through your dashboard."
              primaryColor={primaryColor}
            />
            <StepCard
              number="02"
              title="Customers scan and order"
              description="Users browse the menu, customize items, and place orders with a clean mobile-first flow."
              primaryColor={primaryColor}
            />
            <StepCard
              number="03"
              title="Manage and fulfill in real time"
              description="Track incoming orders, update statuses, and operate from one organized system."
              primaryColor={primaryColor}
            />
          </div>
        </div>
      </section>

      <section className="px-4 py-8 sm:py-10">
        <div className="mx-auto max-w-7xl grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-8">
            <p
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: primaryColor }}
            >
              Why {platformName}
            </p>
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              Built as a product, not just a page
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-500">
              {platformName} is designed as a real product structure with public
              pages, dashboard control, multi-restaurant support, ordering flow,
              and room for SaaS scaling.
            </p>

            <div className="mt-6 space-y-3">
              {[
                "Cleaner UI for both customers and restaurants",
                "Real order management flow with status handling",
                "Dashboard system ready for deeper SaaS expansion",
                "Brandable structure suitable for sale and launch",
              ].map((point) => (
                <div
                  key={point}
                  className="flex items-start gap-3 rounded-[20px] bg-slate-50 px-4 py-3"
                >
                  <div
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black"
                    style={{
                      backgroundColor: `${primaryColor}18`,
                      color: primaryColor,
                    }}
                  >
                    ✓
                  </div>
                  <p className="text-sm font-medium text-slate-700">{point}</p>
                </div>
              ))}
            </div>
          </div>

          <div
            className="rounded-[32px] border border-slate-200 p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-8"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}14, #ffffff 50%, ${secondaryColor}10)`,
            }}
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
              Best Fit
            </p>
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              Perfect for restaurants that want a premium digital presence
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Whether you want QR menus, smoother ordering, or a stronger
              operational dashboard, {platformName} gives you the foundation to
              launch and grow with confidence.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[22px] border border-white bg-white/80 p-4">
                <p className="text-sm font-black text-slate-900">Restaurant owners</p>
                <p className="mt-1 text-sm text-slate-500">
                  Manage menus, orders, and settings from one dashboard.
                </p>
              </div>

              <div className="rounded-[22px] border border-white bg-white/80 p-4">
                <p className="text-sm font-black text-slate-900">SaaS product launch</p>
                <p className="mt-1 text-sm text-slate-500">
                  Build a product structure ready for scale and brand value.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      </>
      ) : null}

      {showCta ? (
      <section className="px-4 pb-14 pt-8 sm:pb-16">
        <div className="mx-auto max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:px-10">
          <p
            className="text-xs font-bold uppercase tracking-[0.18em]"
            style={{ color: primaryColor }}
          >
            Ready to Launch
          </p>
          <h2 className="mt-3 text-3xl font-black text-slate-900 sm:text-4xl">
            Start building a better restaurant experience with {platformName}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">
            Launch branded menus, smarter ordering, and premium dashboard control
            from one clean product experience.
          </p>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5"
              style={{ backgroundColor: primaryColor }}
            >
              Start Now
            </Link>

            <Link
              to="/restaurants"
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
              style={{ borderColor: `${primaryColor}66`, color: secondaryColor }}
            >
              View Restaurants
            </Link>
          </div>
        </div>
      </section>
      ) : null}

      {showFooter ? (
      <footer className="border-t border-slate-200 bg-white px-4 py-6">
        <div
          className={`mx-auto flex max-w-7xl flex-col gap-3 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left ${
            branding.footer_logo_position === "center" ? "sm:flex-col sm:text-center" : ""
          }`}
        >
          <div>
            <BrandMark
              platformName={platformName}
              platformLogo={platformLogo}
              showBrandLogo={showBrandLogo}
              showBrandText={showBrandText}
              className={
                branding.footer_logo_position === "center"
                  ? "justify-center"
                  : "justify-center sm:justify-start"
              }
            />
            <p className="text-sm text-slate-500">{footerText}</p>
          </div>

          <div className="space-y-2 text-sm text-slate-400">
            {branding.show_footer_links !== false && publishedPages.length > 0 ? (
              <div className="flex flex-wrap justify-center gap-3 sm:justify-end">
                {publishedPages.map((page) => (
                  <Link
                    key={page.slug}
                    to={`/${page.slug}`}
                    className="font-bold text-slate-500 transition hover:text-slate-900"
                  >
                    {page.title}
                  </Link>
                ))}
              </div>
            ) : null}
            {socialLinks.length > 0 ? (
              <div className="flex flex-wrap justify-center gap-3 sm:justify-end">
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
            <div>© 2026 {platformName}. All rights reserved.</div>
          </div>
        </div>
      </footer>
      ) : null}
    </div>
  );
}
