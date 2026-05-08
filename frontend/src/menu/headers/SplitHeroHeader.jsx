import { normalizeMediaUrl } from "../../utils/mediaUrl";
import VerifiedBadge from "../../components/VerifiedBadge";

/**
 * SplitHeroHeader — cover on left, restaurant info on right (desktop).
 * On mobile it stacks vertically.
 * Used by: brand_story
 */
export default function SplitHeroHeader({
  theme,
  restaurantName,
  restaurantDescription,
  coverImage,
  restaurantLogo,
  isOpen,
  isVerified,
  stories = [],
  onOpenStoryViewer,
}) {
  const cover = coverImage ? normalizeMediaUrl(coverImage) : null;
  const logo = restaurantLogo ? normalizeMediaUrl(restaurantLogo) : null;
  const initial = String(restaurantName || "R").charAt(0).toUpperCase();
  const hasStory = stories.length > 0;

  const coverFallback = `linear-gradient(135deg, ${theme?.primaryColor || "#0ea5e9"}28, ${theme?.accentColor || "#f97316"}16)`;

  return (
    <section>
      {/* Stacked on mobile → side-by-side on sm+ */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-5">

        {/* Cover — full width on mobile, 55% on desktop */}
        <div
          className={`relative h-52 overflow-hidden sm:h-auto sm:min-h-[220px] sm:w-[55%] sm:shrink-0 ${theme?.heroRadius || "rounded-2xl"}`}
          style={{
            backgroundImage: cover
              ? `linear-gradient(180deg, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.08) 100%), url(${cover})`
              : coverFallback,
            backgroundSize: "cover",
            backgroundPosition: "center",
            ...(!cover ? { background: coverFallback } : {}),
          }}
        />

        {/* Info panel — fills right column on desktop */}
        <div
          className={`flex flex-1 flex-col justify-center border p-4 sm:p-5 ${theme?.card?.className || "rounded-2xl"}`}
          style={{ ...theme?.card?.style, borderColor: theme?.palette?.border }}
        >
          {/* Logo + name row */}
          <div className="flex items-start gap-3">
            <button
              type="button"
              disabled={!hasStory}
              onClick={() => hasStory && onOpenStoryViewer?.(0)}
              className={`relative shrink-0 ${hasStory ? "cursor-pointer" : "cursor-default"}`}
            >
              {hasStory && (
                <span className="absolute -inset-0.5 rounded-xl bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-400" />
              )}
              <div
                className={`relative h-14 w-14 sm:h-16 sm:w-16 overflow-hidden border-2 ${theme?.logo?.className || "rounded-xl"}`}
                style={{ ...theme?.logo?.style, borderColor: hasStory ? "white" : theme?.palette?.border, backgroundColor: theme?.dark ? theme?.palette?.elevated : "#ffffff" }}
              >
                {logo
                  ? <img src={logo} alt={restaurantName} className="h-full w-full object-cover" />
                  : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-black" style={{ color: theme?.primaryColor, backgroundColor: `${theme?.primaryColor}18` }}>
                      {initial}
                    </div>
                  )
                }
              </div>
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: theme?.palette?.text }}>
                  {restaurantName}
                </h1>
                <VerifiedBadge verified={isVerified} />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  style={{
                    backgroundColor: isOpen ? `${theme?.primaryColor}18` : `${theme?.palette?.muted}18`,
                    color: isOpen ? theme?.primaryColor : theme?.palette?.muted,
                  }}
                >
                  {isOpen ? "Open now" : "Closed"}
                </span>
              </div>
            </div>
          </div>

          {/* Description */}
          {restaurantDescription && restaurantDescription !== "Welcome to our menu" && (
            <p className="mt-3 text-sm leading-relaxed" style={{ color: theme?.palette?.muted }}>
              {restaurantDescription}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
