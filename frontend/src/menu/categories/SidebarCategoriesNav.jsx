/**
 * SidebarCategoriesNav — vertical sticky sidebar category list.
 * Used by: mado (desktop), modern (desktop)
 */
export default function SidebarCategoriesNav({ theme, categories = [], activeCategory, onCategoryChange }) {
  const allCategories = [{ id: "all", name: "All" }, ...categories];

  return (
    <nav className="space-y-0.5" aria-label="Menu categories">
      {allCategories.map((cat) => {
        const isActive = String(cat.id) === String(activeCategory);
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onCategoryChange(String(cat.id))}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition-all duration-150 active:scale-[0.98]"
            style={
              isActive
                ? { ...theme?.category?.activeStyle, borderRadius: "0.75rem" }
                : {
                    color: theme?.palette?.muted,
                    backgroundColor: "transparent",
                  }
            }
          >
            <span className="truncate">{cat.name}</span>
            {cat.items_count != null && (
              <span
                className="ml-2 shrink-0 text-[10px] font-black"
                style={{
                  color: isActive ? "inherit" : theme?.primaryColor,
                  opacity: isActive ? 0.8 : 0.7,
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
