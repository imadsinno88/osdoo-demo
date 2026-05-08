import { normalizeMediaUrl } from "../../utils/mediaUrl";
import VerifiedBadge from "../../components/VerifiedBadge";

/**
 * FullCoverHeader — large cover image with logo/name BELOW the cover (no overlap).
 * Used by: modern, bold, dark_premium
 */
export default function FullCoverHeader({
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

  const coverOverlay = theme?.dark
    ? "linear-gradient(180deg, rgba(2,6,23,0.55) 0%, rgba(2,6,23,0.25) 100%)"
    : "linear-gradient(180deg, rgba(15,23,42,0.25) 0%, rgba(15,23,42,0.10) 100%)";

  const coverFallback = `linear-gradient(135deg, ${theme?.primaryColor || "#0ea5e9"}22, ${theme?.accentColor || "#f97316"}16)`;

  const hasStory = stories.length > 0;

  return (
    <section className="space-y-3">
      {/* Cover — full-width, tall, standalone block */}
      <div
        className={`relative h-52 sm:h-60 overflow-hidden ${theme?.heroRadius || "rounded-2xl"}`}
        style={{
          backgroundImage: cover ? `${coverOverlay}, url(${cover})` : coverFallback,
          backgroundSize: "cover",
          backgroundPosition: "center",
          ...(!cover ? { background: coverFallback } : {}),
          borderColor: theme?.palette?.border,
        }}
      >
        {!cover && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-5xl font-black opacity-10" style={{ color: theme?.primaryColor }}>
              {initial}
            </span>
          </div>
        )}
      </div>

      {/* Identity row — logo + name clearly BELOW cover, not overlapping */}
      <div className="flex items-end gap-3 px-1">
        {/* Logo */}
        <button
          type="button"
          disabled={!hasStory}
          onClick={() => hasStory && onOpenStoryViewer?.(0)}
          className={`relative shrink-0 ${hasStory ? "cursor-pointer" : "cursor-default"}`}
        >
          {hasStory && (
            <span className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-400 opacity-90" />
          )}
          <div
            className={`relative h-16 w-16 sm:h-20 sm:w-20 overflow-hidden border-2 bg-white ${theme?.logo?.className || "rounded-2xl"}`}
            style={{ ...theme?.logo?.style, borderColor: hasStory ? "#ffffff" : theme?.palette?.border, backgroundColor: theme?.dark ? theme?.palette?.elevated : "#ffffff" }}
          >
            {logo
              ? <img src={logo} alt={restaurantName} className="h-full w-full object-cover" />
              : (
                <div
                  className="flex h-full w-full items-center justify-center text-2xl font-black"
                  style={{ color: theme?.primaryColor, backgroundColor: `${theme?.primaryColor}18` }}
                >
                  {initial}
                </div>
              )
            }
          </div>
        </button>

        {/* Name + status inline, beside logo */}
        <div className="min-w-0 flex-1 pb-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1
              className="truncate text-xl sm:text-2xl font-black tracking-tight leading-tight"
              style={{ color: theme?.palette?.text }}
            >
              {restaurantName}
            </h1>
            <VerifiedBadge verified={isVerified} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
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

      {/* Description row */}
      {restaurantDescription && restaurantDescription !== "Welcome to our menu" && (
        <p
          className="px-1 text-sm leading-relaxed"
          style={{ color: theme?.palette?.muted }}
        >
          {restaurantDescription}
        </p>
      )}
    </section>
  );
}
