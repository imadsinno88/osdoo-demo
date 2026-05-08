import { useEffect, useRef } from "react";

/**
 * HorizontalChipsNav — scrollable horizontal pill chips with item counts.
 * Used by: modern, dark_premium, brand_story
 */
export default function HorizontalChipsNav({ theme, categories = [], activeCategory, onCategoryChange }) {
  const scrollerRef = useRef(null);
  const allCategories = [{ id: "all", name: "All", items_count: null }, ...categories];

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
      {allCategories.map((cat) => {
        const isActive = String(cat.id) === String(activeCategory);
        return (
          <button
            key={cat.id}
            type="button"
            data-active={isActive}
            onClick={() => onCategoryChange(String(cat.id))}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-95"
            style={
              isActive
                ? theme?.category?.activeStyle
                : theme?.category?.inactiveStyle
            }
          >
            {cat.name}
            {cat.items_count != null && (
              <span
                className="inline-flex h-4.5 min-w-[1.1rem] items-center justify-center rounded-full px-1 text-[9px] font-black"
                style={{
                  backgroundColor: isActive ? "rgba(255,255,255,0.22)" : `${theme?.primaryColor}18`,
                  color: isActive ? "inherit" : theme?.primaryColor,
                }}
              >
                {cat.items_count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
