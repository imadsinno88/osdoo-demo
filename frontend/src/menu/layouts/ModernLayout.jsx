import FullCoverHeader from "../headers/FullCoverHeader";
import HorizontalChipsNav from "../categories/HorizontalChipsNav";
import SidebarCategoriesNav from "../categories/SidebarCategoriesNav";
import GridItemCards from "../items/GridItemCards";
import FloatingCartBar from "../cart/FloatingCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * ModernLayout — Desktop sidebar categories + grid items + floating cart.
 * Differentiator: sticky left sidebar on lg+ (completely unique layout).
 */
export default function ModernLayout({
  theme,
  restaurant,
  restaurantName,
  restaurantDescription,
  coverImage,
  restaurantLogo,
  isOpen,
  isVerified,
  stories,
  onOpenStoryViewer,
  categories,
  filteredMenuItems,
  activeCategory,
  onCategoryChange,
  isShareView,
  itemCount,
  subtotal,
  getItemCartState,
  onOpenItemModal,
  onAddItem,
  onIncreaseItem,
  onDecreaseItem,
  onPreviewImage,
  contactCards,
  socialLinks,
}) {
  const itemProps = { theme, items: filteredMenuItems, categories, activeCategory, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage };

  return (
    <div
      className={`min-h-screen pb-6 ${theme?.container?.className || ""} ${itemCount > 0 ? "max-md:pb-[calc(9rem+env(safe-area-inset-bottom,0px))]" : ""}`}
      style={theme?.container?.style}
    >
      <div className={`mx-auto px-3 sm:px-4 ${theme?.shell || "max-w-7xl"}`}>

        {/* Header */}
        <FullCoverHeader
          theme={theme}
          restaurantName={restaurantName}
          restaurantDescription={restaurantDescription}
          coverImage={coverImage}
          restaurantLogo={restaurantLogo}
          isOpen={isOpen}
          isVerified={isVerified}
          stories={stories}
          onOpenStoryViewer={onOpenStoryViewer}
        />

        {/* Mobile: horizontal chips nav */}
        <div className="lg:hidden">
          <HorizontalChipsNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />
        </div>

        {/* Content area: sidebar (desktop) + items */}
        <div id="osdoo-start-order" className="mt-4 flex gap-6">

          {/* Sticky sidebar — only on lg+ */}
          <aside className="hidden w-52 shrink-0 lg:block">
            <div className="sticky top-4">
              <p className="mb-2 px-3 text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: theme?.palette?.muted }}>
                Categories
              </p>
              <SidebarCategoriesNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />
            </div>
          </aside>

          {/* Main items area */}
          <div className="min-w-0 flex-1">
            <GridItemCards {...itemProps} />
          </div>
        </div>

        <MenuContactFooter restaurantName={restaurantName} contactCards={contactCards} socialLinks={socialLinks} theme={theme} />
      </div>

      <FloatingCartBar theme={theme} restaurant={restaurant} itemCount={itemCount} subtotal={subtotal} isShareView={isShareView} />
    </div>
  );
}
