import { useId, useState } from "react";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

export default function VerifiedBadge({
  size = 18,
  type = "default",
  glow = true,
}) {
  const [show, setShow] = useState(false);
  const gradientId = useId();
  const { platformName } = usePlatformBranding();
  const tooltipText = `Verified by ${platformName}`;

  function renderIcon() {
    if (type === "gold") {
      return (
        <span
          className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-amber-200/80 bg-gradient-to-br from-amber-200 via-yellow-300 to-amber-400 shadow-sm transition duration-200 hover:-translate-y-0.5 ${
            glow ? "shadow-[0_8px_20px_rgba(250,204,21,0.28)]" : ""
          }`}
        >
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" fill="#FEF3C7" />
            <path
              d="M9.5 12.5L11.5 14.5L15 10.5"
              stroke="#1F2937"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );
    }

    if (type === "pro") {
      return (
        <div
          className={`inline-flex items-center rounded-full border border-white/40 bg-white/20 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-white backdrop-blur-md ${
            glow ? "shadow-[0_8px_30px_rgba(29,161,242,0.25)]" : ""
          }`}
        >
          PRO
        </div>
      );
    }

    return (
      <span
        className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-teal-200/80 bg-gradient-to-br from-teal-500 via-cyan-400 to-emerald-400 shadow-sm ring-1 ring-white/70 transition duration-200 hover:-translate-y-0.5 ${
          glow ? "shadow-[0_8px_22px_rgba(20,184,166,0.28)]" : ""
        }`}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#CCFBF1" />
              <stop offset="55%" stopColor="#99F6E4" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>

          <circle cx="12" cy="12" r="10" fill={`url(#${gradientId})`} />

          <path
            d="M9.5 12.5L11.5 14.5L15 10.5"
            stroke="#0F766E"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={tooltipText}
      className="relative inline-flex items-center"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onBlur={() => setShow(false)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setShow((prev) => !prev);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          setShow((prev) => !prev);
        }
      }}
    >
      {renderIcon()}

      {show && (
        <div className="absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2">
          <div className="whitespace-nowrap rounded-xl border border-teal-100/20 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_16px_36px_rgba(15,23,42,0.25)]">
            {tooltipText}
          </div>
          <div className="mx-auto -mt-1 h-2 w-2 rotate-45 bg-slate-950" />
        </div>
      )}
    </span>
  );
}
