import { useCallback, useState } from "react";

/**
 * Build a shareable URL for the current public menu/shop page with `?view=share`.
 * Preserves existing query string keys while forcing `view=share`.
 */
export function getShareViewUrl() {
  if (typeof window === "undefined") return "";
  const u = new URL(window.location.href);
  u.searchParams.set("view", "share");
  return u.toString();
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } finally {
    document.body.removeChild(ta);
  }
}

/**
 * Public menu/shop: share a clean "share view" link. Uses Web Share API when
 * available, otherwise copies to clipboard.
 */
export default function ShareModeButton({
  className = "",
  title = "Share",
  /** Match PublicTopBar cart: same h/w, border, shadow, radius. */
  matchCartButton = false,
}) {
  const [state, setState] = useState("idle");

  const onShare = useCallback(async () => {
    const url = getShareViewUrl();
    if (!url) return;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ url, title: document?.title || "Menu" });
        setState("ok");
        window.setTimeout(() => setState("idle"), 2000);
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }

    try {
      await copyToClipboard(url);
      setState("ok");
      window.setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("err");
      window.setTimeout(() => setState("idle"), 2500);
    }
  }, []);

  const sizeClass = matchCartButton
    ? "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-[color:var(--color-primary)]/35 hover:text-[var(--color-secondary)] active:scale-95 sm:h-11 sm:w-11"
    : "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[color:var(--color-primary)]/35 hover:text-[var(--color-secondary)] active:scale-95 sm:h-10 sm:w-10";

  return (
    <button
      type="button"
      onClick={onShare}
      title={title}
      aria-label={title}
      className={`${sizeClass} ${className}`.trim()}
    >
      {state === "ok" ? (
        <span className="text-[10px] font-extrabold text-emerald-600">Copied</span>
      ) : state === "err" ? (
        <span className="text-[9px] font-bold text-rose-600">!</span>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="M8.59 13.51l6.83 2.98M15.42 6.51l-6.84 2.99" />
        </svg>
      )}
    </button>
  );
}

