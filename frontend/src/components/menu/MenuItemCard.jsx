import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../../utils/currency";
import { normalizeMediaUrl } from "../../utils/mediaUrl";

function getThemeColor(theme, key) {
  const palette = theme?.palette || {};
  if (key === "primary") return theme?.primaryColor || "var(--color-primary)";
  if (key === "accent") return theme?.accentColor || "#F97316";
  if (key === "text") return palette.text || "#0f172a";
  if (key === "muted") return palette.muted || "#64748b";
  if (key === "surface") return palette.surface || "#ffffff";
  return palette.text || "#0f172a";
}

function primaryMoney(amount, settings) {
  return formatMoney(Number(amount || 0), getPrimaryCurrencyCode(settings));
}

function SecondaryPrice({ amount, restaurant, mutedColor }) {
  const label = getSecondaryDisplay(amount, restaurant);
  if (!label) return null;
  return (
    <span
      className="mt-0.5 block text-[10px] font-semibold leading-tight"
      style={{ color: mutedColor }}
    >
      {label}
    </span>
  );
}

function AddOrQuantityControl({
  theme,
  isOpen,
  quantity,
  onAdd,
  onIncrease,
  onDecrease,
  compact = false,
}) {
  const primary = getThemeColor(theme, "primary");
  const text = getThemeColor(theme, "text");
  const surface = getThemeColor(theme, "surface");

  if (quantity <= 0) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onAdd?.();
        }}
        disabled={!isOpen}
        aria-label="Add to order"
        className={`inline-flex shrink-0 items-center justify-center rounded-lg px-2.5 font-bold transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
          compact ? "h-7 min-w-[2.4rem] text-[10px]" : "h-8 min-w-[2.75rem] text-xs"
        }`}
        style={{
          backgroundColor: primary,
          color: theme?.dark ? theme?.palette?.page || "#020617" : "#ffffff",
        }}
      >
        Add
      </button>
    );
  }

  return (
    <div
      className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border p-0.5"
      style={{
        borderColor: `${primary}45`,
        backgroundColor: theme?.dark ? `${primary}1d` : `${primary}12`,
      }}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDecrease?.();
        }}
        aria-label="Decrease quantity"
        className={`inline-flex items-center justify-center rounded-md border font-black leading-none transition-all duration-150 active:scale-95 ${
          compact ? "h-6 w-6 text-xs" : "h-7 w-7 text-sm"
        }`}
        style={{
          borderColor: `${primary}45`,
          color: primary,
          backgroundColor: theme?.dark ? "rgba(15,23,42,0.45)" : surface,
        }}
      >
        −
      </button>
      <span
        className={`min-w-[1.35rem] text-center font-black ${compact ? "text-[10px]" : "text-xs"}`}
        style={{ color: text }}
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onIncrease?.();
        }}
        disabled={!isOpen}
        aria-label="Increase quantity"
        className={`inline-flex items-center justify-center rounded-md font-black leading-none transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
          compact ? "h-6 w-6 text-xs" : "h-7 w-7 text-sm"
        }`}
        style={{
          backgroundColor: primary,
          color: theme?.dark ? theme?.palette?.page || "#020617" : "#ffffff",
        }}
      >
        +
      </button>
    </div>
  );
}

export default function MenuItemCard({
  item,
  theme,
  restaurant,
  mode = "list",
  compact = false,
  isOpen = true,
  quantity = 0,
  onOpen,
  onAdd,
  onIncrease,
  onDecrease,
  onPreviewImage,
  priceColor,
  className = "",
}) {
  const image = normalizeMediaUrl(item?.image || item?.photo || item?.thumbnail || null);
  const text = getThemeColor(theme, "text");
  const muted = getThemeColor(theme, "muted");
  const resolvedPriceColor = priceColor || getThemeColor(theme, "primary");
  const listCardHeightClass = compact ? "min-h-[68px]" : "min-h-[76px]";

  const commonCardClasses = `cursor-pointer border transition-all duration-150 hover:opacity-95 active:scale-[0.99] ${theme?.card?.className || ""}`;
  const commonCardStyle = {
    ...(theme?.card?.style || {}),
    borderColor: theme?.palette?.border,
  };

  const handleOpen = () => {
    if (isOpen) onOpen?.();
  };

  if (mode === "grid") {
    return (
      <article
        role="button"
        tabIndex={isOpen ? 0 : -1}
        aria-disabled={!isOpen}
        onClick={handleOpen}
        onKeyDown={(event) => {
          if (!isOpen) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleOpen();
          }
        }}
        className={`${commonCardClasses} overflow-hidden ${className}`.trim()}
        style={commonCardStyle}
      >
        <div
          className="relative aspect-[5/4] w-full overflow-hidden"
          style={{ backgroundColor: `${getThemeColor(theme, "primary")}12` }}
          onClick={
            image && typeof onPreviewImage === "function"
              ? (event) => {
                  event.stopPropagation();
                  onPreviewImage(image, item?.name || "Menu item image");
                }
              : undefined
          }
        >
          {image ? (
            <img src={image} alt={item?.name || "Menu item"} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xl font-black" style={{ color: muted }}>
              {String(item?.name || "M").charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="space-y-0.5 px-2 py-1.5">
          <h3 className="line-clamp-2 text-[12px] font-black leading-tight" style={{ color: text }}>
            {item?.name}
          </h3>
          <p className="line-clamp-2 min-h-0 text-[10px] leading-[1.35]" style={{ color: muted }}>
            {item?.description || "Prepared fresh and served with care."}
          </p>
          <div className="flex items-end justify-between gap-1.5 pt-0.5">
            <div className="min-w-0">
              <p className="truncate text-[12px] font-black" style={{ color: resolvedPriceColor }}>
                {primaryMoney(item?.price, restaurant)}
              </p>
              <SecondaryPrice amount={item?.price} restaurant={restaurant} mutedColor={muted} />
            </div>
            <AddOrQuantityControl
              theme={theme}
              isOpen={isOpen}
              quantity={quantity}
              onAdd={onAdd}
              onIncrease={onIncrease}
              onDecrease={onDecrease}
              compact
            />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={handleOpen}
      onKeyDown={(event) => {
        if (!isOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleOpen();
        }
      }}
      className={`${commonCardClasses} ${listCardHeightClass} flex items-center gap-2 px-2 py-1.5 ${className}`.trim()}
      style={commonCardStyle}
    >
      <div
        className={`relative shrink-0 overflow-hidden rounded-lg ${compact ? "h-10 w-10" : "h-14 w-14"}`}
        style={{ backgroundColor: `${getThemeColor(theme, "primary")}12` }}
        onClick={
          image && typeof onPreviewImage === "function"
            ? (event) => {
                event.stopPropagation();
                onPreviewImage(image, item?.name || "Menu item image");
              }
            : undefined
        }
      >
        {image ? (
          <img src={image} alt={item?.name || "Menu item"} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-lg font-black" style={{ color: muted }}>
            {String(item?.name || "M").charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-[12px] font-black leading-tight" style={{ color: text }}>
          {item?.name}
        </h3>
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-[1.35]" style={{ color: muted }}>
          {item?.description || "Prepared fresh and served with care."}
        </p>
        <div className="mt-0.5">
          <p className="text-[12px] font-black" style={{ color: resolvedPriceColor }}>
            {primaryMoney(item?.price, restaurant)}
          </p>
          <SecondaryPrice amount={item?.price} restaurant={restaurant} mutedColor={muted} />
        </div>
      </div>

      <AddOrQuantityControl
        theme={theme}
        isOpen={isOpen}
        quantity={quantity}
        onAdd={onAdd}
        onIncrease={onIncrease}
        onDecrease={onDecrease}
      />
    </article>
  );
}
