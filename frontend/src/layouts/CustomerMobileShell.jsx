import { useEffect, useState } from "react";
import DiscoverMobileTopBar from "../components/discover/DiscoverMobileTopBar";
import DiscoverMobileBottomNav from "../components/discover/DiscoverMobileBottomNav";
import PwaInstallButton from "../components/PwaInstallButton";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import { getPublicPlatformSettings } from "../services/platformSettingsService";

/**
 * Shared customer marketplace shell (mobile): top utility bar, bottom nav,
 * safe-area padding, PWA install chip. Desktop: top/bottom chrome is hidden (md:).
 */
export default function CustomerMobileShell({
  children,
  showTopBar = true,
  /** When false, hides Discover bottom nav (e.g. public menu/shop `?view=share`). */
  showBottomNav = true,
  /** When false, hides the floating PWA install chip. */
  showPwaInstall = true,
  /** When set, skips extra settings fetch */
  showLocationLabel: showLocationLabelProp,
  platformName: platformNameProp,
  /** When true, mobile top bar uses discover location prefix / emphasis (Discover page). */
  truthfulLocationLabel = false,
  /** Honest Discover location line (see getDiscoverLocationParts). */
  discoverLocationPrefix = null,
  discoverLocationEmphasis = "Set your delivery location",
  onLocationPress,
  className = "",
  /** Passed through to DiscoverMobileTopBar (e.g. onCartPress, cartBadgeCount). */
  topBarProps = {},
}) {
  const { platformName: brandingName } = usePlatformBranding();
  const platformName = platformNameProp ?? brandingName;

  const [showLocationLabel, setShowLocationLabel] = useState(() =>
    typeof showLocationLabelProp === "boolean" ? showLocationLabelProp : true
  );

  useEffect(() => {
    if (typeof showLocationLabelProp === "boolean") {
      setShowLocationLabel(showLocationLabelProp);
      return;
    }
    let cancelled = false;
    getPublicPlatformSettings()
      .then((ps) => {
        if (!cancelled && ps) {
          setShowLocationLabel(
            ps.public_marketplace_show_location_label !== false
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showLocationLabelProp]);

  return (
    <div
      className={`min-h-screen bg-slate-50 ${
        showBottomNav
          ? "pb-[calc(5.1rem+env(safe-area-inset-bottom))]"
          : "pb-6 md:pb-8"
      } text-slate-900 [--mobile-market-topbar-h:4rem] ${showTopBar ? "pt-[var(--mobile-market-topbar-h)]" : ""} md:pt-0 ${className}`.trim()}
    >
      {showTopBar ? (
        <DiscoverMobileTopBar
          platformName={platformName}
          showLocationLabel={showLocationLabel}
          truthfulLocationLabel={truthfulLocationLabel}
          locationPrefix={discoverLocationPrefix}
          locationEmphasis={discoverLocationEmphasis}
          onLocationPress={
            onLocationPress ||
            (() => window.scrollTo({ top: 0, behavior: "smooth" }))
          }
          {...topBarProps}
        />
      ) : null}
      {children}
      {showPwaInstall ? <PwaInstallButton /> : null}
      {showBottomNav ? <DiscoverMobileBottomNav /> : null}
    </div>
  );
}
