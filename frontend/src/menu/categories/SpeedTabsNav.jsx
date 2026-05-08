import { useEffect, useRef } from "react";

const FAST_FOOD_ICONS = ["🍔", "🍟", "🌮", "🍕", "🥤", "🍰", "🍜", "🥗", "🍱", "🧆", "🍖", "🥪", "🍣", "🥘", "🍿"];

/**
 * SpeedTabsNav — large colored category tabs, ideal for fast-food / quick-service menus.
 * Used by: fast_food, compact, mado (mobile)
 */
export default function SpeedTabsNav({ theme, categories = [], activeCategory, onCategoryChange }) {
  const scrollerRef = useRef(null);
  const allCategories = [{ id: "all", name: "All" }, ...categories];

  useEffect(() => {
    const active = scrollerRef.current?.querySelector("[data-active='true']");
    active?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeCategory]);

  return (
    <nav
      ref={scrollerRef}
      className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none"
      aria-label="Menu categories"
    >
      {allCategories.map((cat, idx) => {
        const isActive = String(cat.id) === String(activeCategory);
        const emoji = FAST_FOOD_ICONS[(idx - 1) % FAST_FOOD_ICONS.length] || "🍽️";
        const showEmoji = cat.id !== "all";

        return (
          <button
            key={cat.id}
            type="button"
            data-active={isActive}
            onClick={() => onCategoryChange(String(cat.id))}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-extrabold whitespace-nowrap transition-all duration-150 active:scale-95 shadow-sm"
            style={
              isActive
                ? { ...theme?.category?.activeStyle, boxShadow: `0 4px 12px ${theme?.primaryColor}40` }
                : { ...theme?.category?.inactiveStyle }
            }
          >
            {showEmoji && <span className="text-base leading-none">{emoji}</span>}
            {cat.name}
          </button>
        );
      })}
    </nav>
  );
}
