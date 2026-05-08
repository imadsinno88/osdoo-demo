import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { formatMoney, getPrimaryCurrencyCode, getSecondaryDisplay } from "../../utils/currency";
import AddQtyControl from "../shared/AddQtyControl";

function groupByCategory(items, categories) {
  const groups = categories.map((cat) => ({
    category: cat,
    items: items.filter((item) => String(item.category_id) === String(cat.id)),
  })).filter((g) => g.items.length > 0);
  const uncategorized = items.filter((item) => !categories.some((c) => String(c.id) === String(item.category_id)));
  if (uncategorized.length) groups.push({ category: { id: "uncategorized", name: "Menu" }, items: uncategorized });
  return groups;
}

function WarmItemCard({ item, theme, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const image = normalizeMediaUrl(item?.image || item?.photo || item?.thumbnail || null);
  const cartState = getItemCartState(item);
  const primary = theme?.primaryColor || "#0ea5e9";
  const accent = theme?.accentColor || "#f97316";

  return (
    <article
      role="button"
      tabIndex={isOpen ? 0 : -1}
      aria-disabled={!isOpen}
      onClick={() => isOpen && onOpenItemModal(item)}
      onKeyDown={(e) => { if (isOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpenItemModal(item); } }}
      className={`cursor-pointer overflow-hidden border transition-all duration-200 hover:opacity-97 hover:-translate-y-0.5 active:scale-[0.99] ${theme?.card?.className || "rounded-2xl"}`}
      style={{ ...theme?.card?.style, borderColor: theme?.palette?.border }}
    >
      {/* Image — 16/10 ratio for warm, slightly wide */}
      <div
        className="relative aspect-[16/10] w-full overflow-hidden"
        style={{ backgroundColor: `${accent}14` }}
        onClick={image && onPreviewImage ? (e) => { e.stopPropagation(); onPreviewImage(image, item?.name); } : undefined}
      >
        {image
          ? <img src={image} alt={item?.name || "Menu item"} loading="lazy" className="h-full w-full object-cover" />
          : (
            <div className="flex h-full w-full items-center justify-center text-3xl font-black" style={{ color: `${accent}45` }}>
              {String(item?.name || "M").charAt(0).toUpperCase()}
            </div>
          )
        }
      </div>
      <div className="space-y-1 px-3 py-2.5">
        <h3 className="line-clamp-1 text-[13px] font-bold leading-tight" style={{ color: theme?.palette?.text }}>
          {item?.name}
        </h3>
        {item?.description && (
          <p className="line-clamp-2 text-[11px] leading-[1.4]" style={{ color: theme?.palette?.muted }}>
            {item.description}
          </p>
        )}
        <div className="flex items-end justify-between gap-1.5 pt-0.5">
          <p className="text-[13px] font-black tabular-nums" style={{ color: accent }}>
            {formatMoney(Number(item?.price || 0), getPrimaryCurrencyCode(restaurant))}
          </p>
          <AddQtyControl
            primaryColor={accent}
            surfaceColor={theme?.palette?.surface}
            textColor={theme?.palette?.text}
            isDark={false}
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
 * AccordionItemsList — categories as expandable accordion sections with warm cards inside.
 * Used by: cafe
 */
export default function AccordionItemsList({ theme, items = [], categories = [], openAccordion, setOpenAccordion, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage }) {
  const groups = groupByCategory(items, categories);
  const primary = theme?.primaryColor || "#0ea5e9";
  const accent = theme?.accentColor || "#f97316";

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm" style={{ borderColor: theme?.palette?.border, color: theme?.palette?.muted }}>
        No items available.
      </div>
    );
  }

  const cardProps = { theme, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage };

  return (
    <div className="space-y-2">
      {groups.map(({ category, items: groupItems }, idx) => {
        const key = String(category.id);
        const isOpen_ = openAccordion === key || (openAccordion === "" && idx === 0);

        return (
          <div
            key={key}
            className={`overflow-hidden border transition-all duration-200 ${theme?.card?.className || "rounded-2xl"}`}
            style={{ ...theme?.card?.style, borderColor: isOpen_ ? `${accent}45` : theme?.palette?.border }}
          >
            {/* Accordion header */}
            <button
              type="button"
              onClick={() => setOpenAccordion(isOpen_ ? "__none__" : key)}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-all duration-150 active:scale-[0.99]"
              aria-expanded={isOpen_}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-black"
                  style={{ backgroundColor: isOpen_ ? accent : `${accent}18`, color: isOpen_ ? "#fff" : accent }}
                >
                  {String(category.name).charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="text-[13px] font-black leading-tight" style={{ color: theme?.palette?.text }}>
                    {category.name}
                  </p>
                  <p className="text-[10px] font-semibold" style={{ color: theme?.palette?.muted }}>
                    {groupItems.length} item{groupItems.length !== 1 ? "s" : ""}
                  </p>
                </div>
              </div>
              <svg
                className={`h-5 w-5 shrink-0 transition-transform duration-200 ${isOpen_ ? "rotate-180" : ""}`}
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                style={{ color: isOpen_ ? accent : theme?.palette?.muted }}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* Accordion content */}
            {isOpen_ && (
              <div className="border-t px-3 pb-3 pt-2.5" style={{ borderColor: `${accent}25` }}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {groupItems.map((item) => (
                    <WarmItemCard key={item.id} item={item} {...cardProps} />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
