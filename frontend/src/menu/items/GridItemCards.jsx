import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../../utils/currency";
import AddQtyControl from "../shared/AddQtyControl";

function getCategoryItems(items, activeCategory) {
  if (!activeCategory || activeCategory === "all") return items;
  return items.filter((item) => String(item.category_id) === String(activeCategory));
}

function ItemCard({ item, theme, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const image = normalizeMediaUrl(item?.image || item?.photo || item?.thumbnail || null);
  const cartState = getItemCartState(item);
  const primary = theme?.primaryColor || "#0ea5e9";
  const priceColor = theme?.dark ? "#ffffff" : primary;

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={() => isOpen && onOpenItemModal(item)}
      onKeyDown={(e) => { if (isOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpenItemModal(item); } }}
      className={`cursor-pointer overflow-hidden border transition-all duration-200 hover:opacity-95 hover:-translate-y-0.5 active:scale-[0.99] ${theme?.card?.className || "rounded-2xl"}`}
      style={{ ...theme?.card?.style, borderColor: theme?.palette?.border }}
    >
      {/* Image */}
      <div
        className="relative aspect-[5/4] w-full overflow-hidden"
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
            <div className="flex h-full w-full items-center justify-center text-3xl font-black" style={{ color: `${primary}50` }}>
              {String(item?.name || "M").charAt(0).toUpperCase()}
            </div>
          )
        }
      </div>

      {/* Info */}
      <div className="space-y-1 px-2.5 py-2">
        <h3 className="line-clamp-2 text-[13px] font-black leading-tight" style={{ color: theme?.palette?.text }}>
          {item?.name}
        </h3>
        {item?.description && (
          <p className="line-clamp-2 text-[11px] leading-[1.4]" style={{ color: theme?.palette?.muted }}>
            {item.description}
          </p>
        )}
        <div className="flex items-end justify-between gap-1.5 pt-0.5">
          <div className="min-w-0">
            <p className="text-[13px] font-black tabular-nums" style={{ color: priceColor }}>
              {formatMoney(Number(item?.price || 0), getPrimaryCurrencyCode(restaurant))}
            </p>
            {(() => { const sec = getSecondaryDisplay(item?.price, restaurant); return sec ? <span className="block text-[10px] font-semibold" style={{ color: theme?.palette?.muted }}>{sec}</span> : null; })()}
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
            size="sm"
          />
        </div>
      </div>
    </article>
  );
}

/**
 * GridItemCards — responsive 2/3-column card grid.
 * Used by: modern, dark_premium
 */
export default function GridItemCards({ theme, items = [], activeCategory, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const visible = getCategoryItems(items, activeCategory);

  if (visible.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm"
        style={{ borderColor: theme?.palette?.border, color: theme?.palette?.muted }}
      >
        No items in this category.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      {visible.map((item) => (
        <ItemCard
          key={item.id}
          item={item}
          theme={theme}
          restaurant={restaurant}
          isOpen={isOpen}
          getItemCartState={getItemCartState}
          onOpenItemModal={onOpenItemModal}
          onAddItem={onAddItem}
          onIncreaseItem={onIncreaseItem}
          onDecreaseItem={onDecreaseItem}
          onPreviewImage={onPreviewImage}
        />
      ))}
    </div>
  );
}
