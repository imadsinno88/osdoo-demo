import { useCallback, useEffect, useRef, useState } from "react";

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

/**
 * Shows when the browser fires beforeinstallprompt; calls prompt() on click.
 * Uses a ref for the event so React StrictMode / re-renders do not drop it.
 */
export default function PwaInstallButton({ className = "" }) {
  const deferredRef = useRef(null);
  const [dismissed, setDismissed] = useState(false);
  const [hasPrompt, setHasPrompt] = useState(false);
  const [standalone, setStandalone] = useState(() => isStandaloneDisplay());

  useEffect(() => {
    setStandalone(isStandaloneDisplay());
  }, []);

  useEffect(() => {
    if (standalone) return;

    function onBeforeInstall(e) {
      e.preventDefault();
      deferredRef.current = e;
      setHasPrompt(true);
    }

    function onAppInstalled() {
      deferredRef.current = null;
      setHasPrompt(false);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [standalone]);

  const onInstallClick = useCallback(async () => {
    const e = deferredRef.current;
    if (!e) return;
    try {
      await e.prompt();
      await e.userChoice;
    } finally {
      deferredRef.current = null;
      setHasPrompt(false);
    }
  }, []);

  if (standalone || dismissed || !hasPrompt) {
    return null;
  }

  return (
    <div
      className={`pointer-events-auto fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-[45] md:bottom-6 md:right-6 ${className}`}
    >
      <button
        type="button"
        onClick={onInstallClick}
        className="flex items-center gap-2 rounded-full border border-[color:var(--color-primary)]/30 bg-white px-4 py-2.5 text-xs font-extrabold text-[var(--color-primary)] shadow-md transition hover:bg-[color:var(--color-primary)]/10 active:scale-[0.98]"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4 shrink-0"
          aria-hidden
        >
          <path
            d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Install app
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="mt-2 block w-full text-center text-[10px] font-semibold text-slate-400 hover:text-slate-600"
        aria-label="Dismiss install prompt"
      >
        Not now
      </button>
    </div>
  );
}

