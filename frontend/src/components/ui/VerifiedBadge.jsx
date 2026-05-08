import { usePlatformBranding } from "../../hooks/usePlatformBranding";

/**
 * Platform verification badge — CSS-only (`.verified-badge` in `index.css`).
 * Place in a `flex w-full min-w-0 items-center gap-2` row next to the business name.
 */
export default function VerifiedBadge({ className = "", verified = true }) {
  if (!verified) return null;

  const { platformName } = usePlatformBranding();
  const label = `Verified by ${platformName}`;

  return (
    <span
      className={["verified-badge", "shrink-0", className].filter(Boolean).join(" ")}
      role="img"
      title={label}
      aria-label={label}
    />
  );
}
