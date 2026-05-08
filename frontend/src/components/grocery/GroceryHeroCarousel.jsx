import { useEffect, useRef, useState } from "react";
import { resolveStorageAssetUrl } from "../../utils/mediaUrl";

/**
 * GroceryHeroCarousel — admin/data-driven promotional banner slider.
 * Renders only the provided banners. If none are provided, renders nothing.
 */
function Slide({ banner }) {
  const imageUrl = resolveStorageAssetUrl(banner?.image || "");

  return (
    <article
      data-banner-id={banner.id}
      className="snap-start shrink-0 w-[88%] sm:w-[72%] md:w-[60%] lg:w-[52%]"
    >
      <div className="group relative flex h-44 w-full overflow-hidden rounded-2xl bg-white text-slate-900 shadow-md sm:h-48">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={banner?.title || "Promotion banner"}
            className="absolute inset-0 h-full w-full object-cover transition duration-300 md:group-hover:scale-[1.02]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-white to-slate-50" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/[0.15] to-transparent" />
        <div className="relative z-10 flex flex-1 flex-col justify-end p-5 sm:p-6">
          <div className="max-w-[78%]">
            {banner?.title ? (
              <h3 className="text-xl font-black leading-tight text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.18)] sm:text-2xl">
                {banner.title}
              </h3>
            ) : null}
            {banner?.subtitle ? (
              <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-white/95">
                {banner.subtitle}
              </p>
            ) : null}
            {banner?.cta_text ? (
              <span className="mt-3 inline-flex w-max items-center rounded-full bg-white/88 px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] text-slate-900 shadow-sm">
                {banner.cta_text}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function GroceryHeroCarousel({ banners = [] }) {
  const scrollerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const safeBanners = Array.isArray(banners) ? banners.filter(Boolean) : [];

  // Observe slide visibility so the dot indicator follows the user's
  // swipe position. 0.5 threshold ensures the "most visible" slide
  // wins when two are partially shown.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const slides = Array.from(
      scroller.querySelectorAll("[data-banner-id]")
    );
    if (slides.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry = null;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (
            !bestEntry ||
            entry.intersectionRatio > bestEntry.intersectionRatio
          ) {
            bestEntry = entry;
          }
        }
        if (!bestEntry) return;
        const idx = slides.indexOf(bestEntry.target);
        if (idx >= 0) setActiveIndex(idx);
      },
      {
        root: scroller,
        threshold: [0.25, 0.5, 0.75, 1],
      }
    );

    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [safeBanners]);

  if (safeBanners.length === 0) {
    return null;
  }

  function scrollToIndex(idx) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const target = scroller.querySelector(
      `[data-banner-id="${safeBanners[idx]?.id}"]`
    );
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  }

  return (
    <section aria-label="Promotions" className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {safeBanners.map((banner) => (
          <Slide key={banner.id} banner={banner} />
        ))}
      </div>

      <div
        className="mt-2 flex items-center justify-center gap-1.5"
        role="tablist"
        aria-label="Banner indicators"
      >
        {safeBanners.map((banner, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={banner.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Banner ${idx + 1}`}
              onClick={() => scrollToIndex(idx)}
              className={
                active
                  ? "h-1.5 w-6 rounded-full bg-red-600 transition"
                  : "h-1.5 w-1.5 rounded-full bg-slate-300 transition hover:bg-slate-400"
              }
            />
          );
        })}
      </div>
    </section>
  );
}
