import { normalizeMediaUrl } from "../../utils/mediaUrl";
import VerifiedBadge from "../../components/VerifiedBadge";

/**
 * CenteredBrandHero — cover with logo centered and overlapping the cover bottom.
 * Used by: cafe, elegant, minimal
 */
export default function CenteredBrandHero({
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
  const isRound = theme?.logo?.className?.includes("rounded-full");

  return (
    <section className="text-center">
      {/* Cover */}
      <div
        className={`relative h-44 sm:h-52 overflow-hidden ${theme?.heroRadius || "rounded-2xl"}`}
        style={{
          backgroundImage: cover
            ? `linear-gradient(180deg, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.10) 100%), url(${cover})`
            : coverFallback,
          backgroundSize: "cover",
          backgroundPosition: "center",
          ...(!cover ? { background: coverFallback } : {}),
        }}
      />

      {/* Logo — centered, overlapping cover bottom */}
      <div className="-mt-10 sm:-mt-12 flex justify-center">
        <button
          type="button"
          disabled={!hasStory}
          onClick={() => hasStory && onOpenStoryViewer?.(0)}
          className={`relative ${hasStory ? "cursor-pointer" : "cursor-default"}`}
        >
          {hasStory && (
            <span
              className={`absolute -inset-1 bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-400 ${isRound ? "rounded-full" : "rounded-2xl"}`}
            />
          )}
          <div
            className={`relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden border-4 shadow-xl ${theme?.logo?.className || "rounded-2xl"}`}
            style={{
              ...theme?.logo?.style,
              borderColor: hasStory ? "white" : theme?.palette?.surface,
              backgroundColor: theme?.dark ? theme?.palette?.elevated : (theme?.template === "cafe" ? "#FFFBF6" : "#ffffff"),
            }}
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
      </div>

      {/* Centered info */}
      <div className="mt-3 px-4">
        <div className="flex items-center justify-center gap-1.5">
          <h1
            className="text-xl sm:text-2xl font-black tracking-tight"
            style={{ color: theme?.palette?.text }}
          >
            {restaurantName}
          </h1>
          <VerifiedBadge verified={isVerified} />
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <span
            className="inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide"
            style={{
              backgroundColor: isOpen ? `${theme?.primaryColor}18` : `${theme?.palette?.muted}18`,
              color: isOpen ? theme?.primaryColor : theme?.palette?.muted,
            }}
          >
            {isOpen ? "Open now" : "Closed"}
          </span>
        </div>
        {restaurantDescription && restaurantDescription !== "Welcome to our menu" && (
          <p
            className="mx-auto mt-2 max-w-md text-sm leading-relaxed"
            style={{ color: theme?.palette?.muted }}
          >
            {restaurantDescription}
          </p>
        )}
      </div>
    </section>
  );
}
