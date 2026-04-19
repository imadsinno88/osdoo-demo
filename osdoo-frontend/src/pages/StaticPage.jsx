import { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import AppIcon from "../components/AppIcon";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

function pageSlugFromPath(pathname) {
  return String(pathname || "")
    .replace(/^\/+/, "")
    .split("/")[0]
    .trim();
}

function paragraphsFromContent(content) {
  return String(content || "")
    .split(/\n{2,}|\r\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function socialIconName(key) {
  return String(key || "").replace("_url", "");
}

function BrandMark({
  platformName,
  platformLogo,
  showBrandLogo,
  showBrandText,
}) {
  return (
    <Link to="/" className="inline-flex items-center gap-3">
      {showBrandLogo ? (
        <img
          src={platformLogo}
          alt={`${platformName} logo`}
          className="h-10 w-10 rounded-xl object-contain"
        />
      ) : null}
      {showBrandText ? (
        <span className="text-sm font-black text-slate-900">
          {platformName}
        </span>
      ) : null}
    </Link>
  );
}

export default function StaticPage() {
  const location = useLocation();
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

  const slug = pageSlugFromPath(location.pathname);
  const page = useMemo(() => {
    if (!Array.isArray(branding.pages_config)) return null;

    return (
      branding.pages_config.find(
        (candidate) =>
          candidate?.published !== false &&
          String(candidate?.slug || "").trim() === slug
      ) || null
    );
  }, [branding.pages_config, slug]);

  useEffect(() => {
    if (!page) return;

    document.title = page.seo_title || page.title || platformName;

    const description = String(page.seo_description || page.subtitle || "").trim();
    if (!description) return;

    let meta = document.querySelector("meta[name='description']");
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", description);
  }, [page, platformName]);

  const contentParagraphs = paragraphsFromContent(page?.content);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <BrandMark
            platformName={platformName}
            platformLogo={platformLogo}
            showBrandLogo={showBrandLogo}
            showBrandText={showBrandText}
          />

          <Link
            to="/restaurants"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            Restaurants
          </Link>
        </div>
      </header>

      <main className="px-4 py-8 sm:py-12">
        <div className="mx-auto max-w-5xl">
          {page ? (
            <article className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_18px_60px_rgba(15,23,42,0.06)]">
              <div
                className="px-6 py-8 text-white sm:px-8 sm:py-10"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                }}
              >
                <p className="text-xs font-black uppercase tracking-[0.22em] text-white/75">
                  {platformName}
                </p>
                <h1 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">
                  {page.title}
                </h1>
                {page.subtitle ? (
                  <p className="mt-4 max-w-3xl text-base leading-8 text-white/82">
                    {page.subtitle}
                  </p>
                ) : null}
              </div>

              <div className="space-y-5 px-6 py-7 sm:px-8 sm:py-9">
                {contentParagraphs.length > 0 ? (
                  contentParagraphs.map((paragraph, index) => (
                    <p
                      key={`${page.slug}-paragraph-${index}`}
                      className="text-sm leading-7 text-slate-600 sm:text-base sm:leading-8"
                    >
                      {paragraph}
                    </p>
                  ))
                ) : (
                  <p className="text-sm leading-7 text-slate-500">
                    This page is published and ready for content.
                  </p>
                )}

                {slug === "contact" ? (
                  <div className="mt-6 grid gap-3 rounded-[24px] border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                    {branding.support_email ? (
                      <a
                        href={`mailto:${branding.support_email}`}
                        className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm"
                      >
                        Email: {branding.support_email}
                      </a>
                    ) : null}
                    {branding.support_phone ? (
                      <a
                        href={`tel:${branding.support_phone}`}
                        className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm"
                      >
                        Phone: {branding.support_phone}
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>
          ) : (
            <div className="rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-[0_18px_60px_rgba(15,23,42,0.06)]">
              <p
                className="text-xs font-black uppercase tracking-[0.22em]"
                style={{ color: primaryColor }}
              >
                Page unavailable
              </p>
              <h1 className="mt-3 text-3xl font-black text-slate-900">
                This page is not published
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">
                The page may be disabled from platform settings or not configured
                yet.
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold text-white shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                Back to Home
              </Link>
            </div>
          )}
        </div>
      </main>

      {branding.show_footer !== false ? (
        <footer className="border-t border-slate-200 bg-white px-4 py-6">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div>
              <BrandMark
                platformName={platformName}
                platformLogo={platformLogo}
                showBrandLogo={showBrandLogo}
                showBrandText={showBrandText}
              />
              <p className="mt-2 text-sm text-slate-500">
                {branding.footer_text || "Premium QR Menu & Ordering Platform"}
              </p>
            </div>

            {socialLinks.length > 0 ? (
              <div className="flex justify-center gap-2 sm:justify-end">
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
        </footer>
      ) : null}
    </div>
  );
}
