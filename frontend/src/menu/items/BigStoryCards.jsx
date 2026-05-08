import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../../utils/currency";
import AddQtyControl from "../shared/AddQtyControl";

function getCategoryItems(items, activeCategory) {
  if (!activeCategory || activeCategory === "all") return items;
  return items.filter((item) => String(item.category_id) === String(activeCategory));
}

function getCategoryName(item, categories) {
  const cat = categories.find((c) => String(c.id) === String(item.category_id));
  return cat?.name || null;
}

/**
 * BigStoryCards — full-width cards with large hero-style images.
 * Used by: brand_story
 */
export default function BigStoryCards({ theme, items = [], categories = [], activeCategory, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const visible = getCategoryItems(items, activeCategory);
  const primary = theme?.primaryColor || "#0ea5e9";

  if (visible.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm" style={{ borderColor: theme?.palette?.border, color: theme?.palette?.muted }}>
        No items in this category.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {visible.map((item) => {
        const image = normalizeMediaUrl(item?.image || item?.photo || item?.thumbnail || null);
        const cartState = getItemCartState(item);
        const catName = getCategoryName(item, categories);

        return (
          <article
            key={item.id}
            role="button"
            tabIndex={isOpen ? 0 : -1}
            aria-disabled={!isOpen}
            onClick={() => isOpen && onOpenItemModal(item)}
            onKeyDown={(e) => { if (isOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpenItemModal(item); } }}
            className={`cursor-pointer overflow-hidden border transition-all duration-200 hover:opacity-97 hover:-translate-y-0.5 active:scale-[0.99] ${theme?.card?.className || "rounded-2xl"}`}
            style={{ ...theme?.card?.style, borderColor: theme?.palette?.border }}
          >
            {/* Large image */}
            <div
              className="relative h-48 w-full overflow-hidden sm:h-56"
              style={{ backgroundColor: `${primary}12` }}
              onClick={
                image && onPreviewImage
                  ? (e) => { e.stopPropagation(); onPreviewImage(image, item?.name); }
                  : undefined
              }
            >
              {image
                ? <img src={image} alt={item?.name || "Menu item"} loading="lazy" className="h-full w-full object-cover" />
                : (
                  <div className="flex h-full w-full items-center justify-center" style={{ background: `linear-gradient(135deg, ${primary}18, ${theme?.accentColor || "#f97316"}10)` }}>
                    <span className="text-5xl font-black" style={{ color: `${primary}35` }}>
                      {String(item?.name || "M").charAt(0).toUpperCase()}
                    </span>
                  </div>
                )
              }
            </div>

            {/* Content */}
            <div className="p-4 sm:p-5">
              {catName && (
                <p className="mb-1 text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: primary }}>
                  {catName}
                </p>
              )}
              <h3 className="text-lg font-black leading-tight" style={{ color: theme?.palette?.text }}>
                {item?.name}
              </h3>
              {item?.description && (
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed" style={{ color: theme?.palette?.muted }}>
                  {item.description}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-lg font-black tabular-nums" style={{ color: primary }}>
                    {formatMoney(Number(item?.price || 0), getPrimaryCurrencyCode(restaurant))}
                  </p>
                  {(() => { const sec = getSecondaryDisplay(item?.price, restaurant); return sec ? <span className="block text-[11px] font-semibold" style={{ color: theme?.palette?.muted }}>{sec}</span> : null; })()}
                </div>
                <AddQtyControl
                  primaryColor={primary}
                  surfaceColor={theme?.palette?.surface}
                  textColor={theme?.palette?.text}
                  isDark={theme?.dark}
                  isOpen={isOpen}
                  quantity={cartState.quantity}
                  onAdd={() => onAddItem(item)}
                  onIncrease={() => onIncreaseItem(item)}
                  onDecrease={() => onDecreaseItem(item)}
                />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
