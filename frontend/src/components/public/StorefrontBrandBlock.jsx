import { useState } from "react";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import { normalizeMediaUrl } from "../../utils/mediaUrl";

/**
 * Second row of the shop header: logo + mode label + name (+ verified) + subtitle.
 * Shipped with GroceryHeader below PublicTopBar — not the public menu Hero.
 */
function StorefrontLogo({ src, name, hasStories, onLogoClick }) {
  const [failed, setFailed] = useState(false);
  const normalizedSrc = normalizeMediaUrl(src);
  const showImage = Boolean(normalizedSrc) && !failed;
  const initial = String(name || "?").trim().charAt(0).toUpperCase() || "?";

  const face = (
    <div
      className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[inherit] border border-white bg-white ${
        hasStories ? "shadow-inner" : "shadow-sm"
      }`}
    >
      {showImage ? (
        <img
          src={normalizedSrc}
          alt={name || "Shop"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-base font-black text-red-700">{initial}</span>
      )}
    </div>
  );

  if (hasStories && typeof onLogoClick === "function") {
    return (
      <button
        type="button"
        onClick={onLogoClick}
        aria-label="View stories"
        className="relative z-0 shrink-0 rounded-2xl bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-400 p-[3px] shadow-[0_0_0_1px_rgba(255,255,255,0.85),0_8px_24px_rgba(244,63,94,0.28)] transition hover:brightness-105 active:scale-95"
      >
        <div className="overflow-hidden rounded-[0.6rem] ring-2 ring-white">{face}</div>
      </button>
    );
  }

  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {showImage ? (
        <img
          src={normalizedSrc}
          alt={name || "Shop"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-base font-black text-red-700">{initial}</span>
      )}
    </div>
  );
}

export default function StorefrontBrandBlock({
  modeLabel = "Grocery",
  shopName,
  shopLogo,
  subtitle,
  isVerified = false,
  hasStories = false,
  onLogoClick,
}) {
  const { platformName } = usePlatformBranding();

  return (
    <div className="flex items-center justify-between gap-3 pt-1 pb-3">
      <div className="flex min-w-0 items-center gap-3">
        <StorefrontLogo
          src={shopLogo}
          name={shopName}
          hasStories={hasStories}
          onLogoClick={onLogoClick}
        />
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-primary)]">
            {modeLabel}
          </p>
          <h2 className="flex min-w-0 items-center gap-1.5 text-base font-black text-slate-900 sm:text-lg">
            <span className="truncate">{shopName || "Shop"}</span>
            {isVerified ? (
              <span
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-[10px] font-bold leading-none text-white"
                role="img"
                aria-label={`Verified by ${platformName}`}
                title={`Verified by ${platformName}`}
              >
                ✓
              </span>
            ) : null}
          </h2>
          {subtitle ? (
            <p className="truncate text-[11px] font-semibold text-slate-500">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

