import CompactTopBarHeader from "../headers/CompactTopBarHeader";
import SidebarCategoriesNav from "../categories/SidebarCategoriesNav";
import SpeedTabsNav from "../categories/SpeedTabsNav";
import MarketRows from "../items/MarketRows";
import FixedBottomCartBar from "../cart/FixedBottomCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * MadoLayout — compact header + desktop sidebar + market rows + full-width cart.
 * Differentiator: grocery/marketplace UX — vertical sticky sidebar on desktop, compact market rows.
 */
export default function MadoLayout({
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
  const marketProps = { theme, items: filteredMenuItems, categories, activeCategory, restaurant, isOpen, getItemCartState, onOpenItemModal, onAddItem, onIncreaseItem, onDecreaseItem, onPreviewImage };

  return (
    <div
      className={`min-h-screen pb-6 ${theme?.container?.className || ""} ${itemCount > 0 ? "max-md:pb-[calc(8rem+env(safe-area-inset-bottom,0px))]" : ""}`}
      style={theme?.container?.style}
    >
      <div className={`mx-auto px-3 sm:px-4 ${theme?.shell || "max-w-5xl"}`}>

        <CompactTopBarHeader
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

        {/* Mobile: speed tabs */}
        <div className="md:hidden">
          <SpeedTabsNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />
        </div>

        {/* Content: sidebar (md+) + items */}
        <div id="osdoo-start-order" className="mt-3 flex gap-4">

          {/* Left sidebar — md+ only */}
          <aside className="hidden w-44 shrink-0 md:block">
            <div className="sticky top-4">
              <p className="mb-1.5 px-3 text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: theme?.palette?.muted }}>
                Categories
              </p>
              <SidebarCategoriesNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />
            </div>
          </aside>

          {/* Market rows */}
          <div className="min-w-0 flex-1">
            <MarketRows {...marketProps} />
          </div>
        </div>

        <MenuContactFooter restaurantName={restaurantName} contactCards={contactCards} socialLinks={socialLinks} theme={theme} />
      </div>

      <FixedBottomCartBar theme={theme} restaurant={restaurant} itemCount={itemCount} subtotal={subtotal} isShareView={isShareView} />
    </div>
  );
}
