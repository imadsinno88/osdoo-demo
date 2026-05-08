import { normalizeMediaUrl } from "../../utils/mediaUrl";
import VerifiedBadge from "../../components/VerifiedBadge";

/**
 * CompactTopBarHeader — short cover strip + horizontal identity bar (Toters/Careem style).
 * Used by: fast_food, compact
 */
export default function CompactTopBarHeader({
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

  const coverFallback = `linear-gradient(135deg, ${theme?.primaryColor || "#0ea5e9"}28, ${theme?.accentColor || "#f97316"}18)`;

  return (
    <section className="space-y-2">
      {/* Short cover strip */}
      {cover ? (
        <div
          className={`relative h-28 sm:h-36 overflow-hidden ${theme?.heroRadius || "rounded-2xl"}`}
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.18) 0%, rgba(15,23,42,0.08) 100%), url(${cover})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
      ) : (
        <div
          className={`h-16 ${theme?.heroRadius || "rounded-2xl"}`}
          style={{ background: coverFallback }}
        />
      )}

      {/* Horizontal identity bar — logo + name + status all inline */}
      <div
        className={`flex items-center gap-3 border px-3 py-2.5 ${theme?.card?.className || "rounded-2xl"}`}
        style={{ ...theme?.card?.style, backgroundColor: theme?.palette?.surface, borderColor: theme?.palette?.border }}
      >
        {/* Logo — small square */}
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
            className={`relative h-12 w-12 overflow-hidden border ${theme?.logo?.className || "rounded-xl"}`}
            style={{ ...theme?.logo?.style, backgroundColor: theme?.dark ? theme?.palette?.elevated : "#ffffff", borderColor: hasStory ? "white" : theme?.palette?.border }}
          >
            {logo
              ? <img src={logo} alt={restaurantName} className="h-full w-full object-cover" />
              : (
                <div
                  className="flex h-full w-full items-center justify-center text-lg font-black"
                  style={{ color: theme?.primaryColor, backgroundColor: `${theme?.primaryColor}18` }}
                >
                  {initial}
                </div>
              )
            }
          </div>
        </button>

        {/* Info — compressed inline */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1
              className="truncate text-base font-black tracking-tight"
              style={{ color: theme?.palette?.text }}
            >
              {restaurantName}
            </h1>
            <VerifiedBadge verified={isVerified} />
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: isOpen ? `${theme?.primaryColor}18` : `${theme?.palette?.muted}18`,
                color: isOpen ? theme?.primaryColor : theme?.palette?.muted,
              }}
            >
              {isOpen ? "Open" : "Closed"}
            </span>
            {restaurantDescription && restaurantDescription !== "Welcome to our menu" && (
              <p className="line-clamp-1 text-[11px]" style={{ color: theme?.palette?.muted }}>
                {restaurantDescription}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
