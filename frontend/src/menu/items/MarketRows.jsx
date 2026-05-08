import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../../utils/currency";
import AddQtyControl from "../shared/AddQtyControl";

function getCategoryItems(items, activeCategory) {
  if (!activeCategory || activeCategory === "all") return items;
  return items.filter((item) => String(item.category_id) === String(activeCategory));
}

function groupByCategory(items, categories) {
  const groups = categories.map((cat) => ({
    category: cat,
    items: items.filter((item) => String(item.category_id) === String(cat.id)),
  })).filter((g) => g.items.length > 0);
  const uncategorized = items.filter((item) => !categories.some((c) => String(c.id) === String(item.category_id)));
  if (uncategorized.length) groups.push({ category: { id: "uncategorized", name: "Other" }, items: uncategorized });
  return groups;
}

function MarketRow({ item, theme, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const image = normalizeMediaUrl(item?.image || item?.photo || item?.thumbnail || null);
  const cartState = getItemCartState(item);
  const primary = theme?.primaryColor || "#0ea5e9";

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={() => isOpen && onOpenItemModal(item)}
      onKeyDown={(e) => { if (isOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpenItemModal(item); } }}
      className="flex min-h-[60px] cursor-pointer items-center gap-2.5 border-b py-2.5 transition-all duration-150 active:scale-[0.99] last:border-b-0 hover:bg-slate-50/50"
      style={{ borderColor: theme?.palette?.border }}
    >
      {/* Compact square image */}
      <div
        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl"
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
            <div className="flex h-full w-full items-center justify-center text-base font-black" style={{ color: `${primary}55` }}>
              {String(item?.name || "M").charAt(0).toUpperCase()}
            </div>
          )
        }
      </div>

      {/* Name + description */}
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-1 text-[13px] font-bold leading-tight" style={{ color: theme?.palette?.text }}>
          {item?.name}
        </h3>
        {item?.description && (
          <p className="line-clamp-1 text-[11px]" style={{ color: theme?.palette?.muted }}>
            {item.description}
          </p>
        )}
        <p className="mt-0.5 text-[12px] font-black tabular-nums" style={{ color: primary }}>
          {formatMoney(Number(item?.price || 0), getPrimaryCurrencyCode(restaurant))}
        </p>
      </div>

      {/* Add/qty on far right */}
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
    </article>
  );
}

/**
 * MarketRows — super compact market-style rows grouped by category.
 * Used by: mado
 */
export default function MarketRows({ theme, items = [], categories = [], activeCategory, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const visible = getCategoryItems(items, activeCategory);
  const groups = activeCategory === "all" ? groupByCategory(visible, categories) : [{ category: null, items: visible }];

  if (visible.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm" style={{ borderColor: theme?.palette?.border, color: theme?.palette?.muted }}>
        No items in this category.
      </div>
    );
  }

  const rowProps = { theme, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage };

  return (
    <div className="space-y-4">
      {groups.map(({ category, items: groupItems }) => (
        <div key={category?.id || "all"}>
          {category && activeCategory === "all" && (
            <h2
              className="mb-1.5 text-[11px] font-black uppercase tracking-[0.18em]"
              style={{ color: theme?.primaryColor }}
            >
              {category.name}
            </h2>
          )}
          <div
            className={`overflow-hidden border px-3 ${theme?.card?.className || "rounded-2xl"}`}
            style={{ ...theme?.card?.style, borderColor: theme?.palette?.border }}
          >
            {groupItems.map((item) => (
              <MarketRow key={item.id} item={item} {...rowProps} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
