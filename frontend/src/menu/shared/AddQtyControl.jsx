export default function AddQtyControl({
  primaryColor = "#0ea5e9",
  surfaceColor = "#ffffff",
  textColor = "#0f172a",
  isDark = false,
  isOpen = true,
  quantity = 0,
  onAdd,
  onIncrease,
  onDecrease,
  size = "md",
}) {
  const compact = size === "sm";
  const bg = isDark ? "rgba(15,23,42,0.45)" : surfaceColor;
  const labelColor = isDark ? "#020617" : "#ffffff";

  if (quantity <= 0) {
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onAdd?.(); }}
        disabled={!isOpen}
        aria-label="Add to order"
        className={`inline-flex shrink-0 items-center justify-center rounded-lg font-bold transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
          compact ? "h-7 min-w-[2.25rem] text-[10px]" : "h-8 min-w-[2.75rem] text-xs"
        }`}
        style={{ backgroundColor: primaryColor, color: labelColor }}
      >
        Add
      </button>
    );
  }

  return (
    <div
      className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border p-0.5"
      style={{ borderColor: `${primaryColor}45`, backgroundColor: isDark ? `${primaryColor}1d` : `${primaryColor}12` }}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onDecrease?.(); }}
        aria-label="Remove one"
        className={`inline-flex items-center justify-center rounded-md border font-black leading-none transition-all duration-150 active:scale-95 ${
          compact ? "h-6 w-6 text-xs" : "h-7 w-7 text-sm"
        }`}
        style={{ borderColor: `${primaryColor}45`, color: primaryColor, backgroundColor: bg }}
      >
        −
      </button>
      <span
        className={`min-w-[1.35rem] text-center font-black ${compact ? "text-[10px]" : "text-xs"}`}
        style={{ color: textColor }}
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onIncrease?.(); }}
        disabled={!isOpen}
        aria-label="One more"
        className={`inline-flex items-center justify-center rounded-md font-black leading-none transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
          compact ? "h-6 w-6 text-xs" : "h-7 w-7 text-sm"
        }`}
        style={{ backgroundColor: primaryColor, color: labelColor }}
      >
        +
      </button>
    </div>
  );
}
