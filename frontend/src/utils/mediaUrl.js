/**
 * Resolves public media URLs for the browser.
 * 1) http:// or https:// — returned unchanged.
 * 2) /storage/... or storage/... — built from the Laravel API origin (VITE_API_BASE_URL),
 *    never a bare /storage/... in production when the origin cannot be resolved.
 * 3) Dev, VITE_API_BASE_URL missing: http://127.0.0.1:8000
 * 4) Production, VITE missing: "" + one config warning (no broken relative storage links).
 */

const DEV_FALLBACK_API_ORIGIN = "http://127.0.0.1:8000";

let hasWarnedMissingVite = false;

/** True for loopback and RFC1918 private IPv4 (dev-only remapping to VITE API origin). */
function isLocalOrPrivateLanHost(hostname) {
  if (!hostname) return false;
  const h = String(hostname).toLowerCase();
  if (h === "localhost") return true;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function toAbsoluteStoragePath(value) {
  const v = String(value).trim();
  if (v.startsWith("/storage/")) {
    return v;
  }
  if (v.startsWith("storage/")) {
    return `/${v}`;
  }
  return v.startsWith("/") ? v : `/${v}`;
}

function isLocalPublicAssetPath(value) {
  const v = String(value || "").trim();
  return (
    v.startsWith("/images/") ||
    v.startsWith("images/") ||
    v.startsWith("/assets/") ||
    v.startsWith("assets/") ||
    v.startsWith("/icon-") ||
    v.startsWith("icon-") ||
    v.startsWith("/vite.svg") ||
    v.startsWith("vite.svg")
  );
}

function isLikelyStorageRelativePath(value) {
  const v = String(value || "").trim().replace(/^\/+/, "");
  if (!v) return false;
  if (v.startsWith("storage/")) return true;

  return /^(uploads|restaurants|categories|items|stories|platform|logos|covers)\//i.test(
    v
  );
}

/**
 * @returns {string | null} origin with no trailing slash, or null if unset/invalid in production
 */
function getStorageOrigin() {
  const raw = String(import.meta.env.VITE_API_BASE_URL || "").trim();

  if (raw && /^https?:\/\//i.test(raw)) {
    try {
      return new URL(raw).origin;
    } catch {
      if (import.meta.env.DEV) {
        if (!hasWarnedMissingVite) {
          hasWarnedMissingVite = true;
          console.warn(
            "VITE_API_BASE_URL is not a valid URL; using dev storage origin (http://127.0.0.1:8000)."
          );
        }
        return DEV_FALLBACK_API_ORIGIN;
      }
      if (!hasWarnedMissingVite) {
        hasWarnedMissingVite = true;
        console.warn(
          "VITE_API_BASE_URL is not a valid URL. Cannot build absolute storage URLs. Fix your deployment configuration."
        );
      }
      return null;
    }
  }

  if (import.meta.env.DEV) {
    if (!raw && !hasWarnedMissingVite) {
      hasWarnedMissingVite = true;
      console.warn(
        "VITE_API_BASE_URL is missing; using dev storage origin (http://127.0.0.1:8000)."
      );
    }
    return DEV_FALLBACK_API_ORIGIN;
  }

  if (!raw) {
    if (!hasWarnedMissingVite) {
      hasWarnedMissingVite = true;
      console.warn(
        "VITE_API_BASE_URL is not set. Cannot build absolute storage URLs. Set it to your Laravel API origin. Rebuild after changing .env."
      );
    }
    return null;
  }

  if (!hasWarnedMissingVite) {
    hasWarnedMissingVite = true;
    console.warn(
      "VITE_API_BASE_URL must be an absolute http(s) URL to resolve /storage/ assets."
    );
  }
  return null;
}

/**
 * @param {string | null | undefined} url
 * @returns {string}
 */
export function normalizeMediaUrl(url) {
  if (url == null) {
    return "";
  }
  const value = String(url).trim();
  if (!value) {
    return "";
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      const path = parsed.pathname || "";
      if (path.includes("/storage/") && isLocalOrPrivateLanHost(parsed.hostname)) {
        const targetOrigin = getStorageOrigin();
        if (targetOrigin) {
          return `${targetOrigin}${path}${parsed.search}${parsed.hash}`;
        }
      }
    } catch {
      // keep original string below
    }
    return value;
  }

  if (value.startsWith("/storage")) {
    const origin = getStorageOrigin();
    if (origin) {
      return `${origin}${value}`;
    }
    return "";
  }

  if (value.startsWith("//") && typeof window !== "undefined" && window.location?.protocol) {
    return `${window.location.protocol}${value}`;
  }

  const isStoragePath = value.startsWith("/storage/") || value.startsWith("storage/");

  if (isStoragePath) {
    const path = toAbsoluteStoragePath(value);
    const origin = getStorageOrigin();
    if (origin) {
      return `${origin}${path}`;
    }
    return "";
  }

  if (isLocalPublicAssetPath(value)) {
    return value.startsWith("/") ? value : `/${value}`;
  }

  if (isLikelyStorageRelativePath(value)) {
    const origin = getStorageOrigin();
    if (!origin) return "";
    const path = value.replace(/^\/+/, "");
    return `${origin}/storage/${path}`;
  }

  return value;
}

export function resolveStorageAssetUrl(rawValue) {
  return normalizeMediaUrl(rawValue);
}
