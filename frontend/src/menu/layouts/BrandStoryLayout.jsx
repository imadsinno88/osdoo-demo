import SplitHeroHeader from "../headers/SplitHeroHeader";
import HorizontalChipsNav from "../categories/HorizontalChipsNav";
import BigStoryCards from "../items/BigStoryCards";
import FloatingCartBar from "../cart/FloatingCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * BrandStoryLayout — desktop split hero + chip nav + large story cards + floating cart.
 * Differentiator: cover+info side-by-side on desktop, full-bleed story-card items.
 */
export default function BrandStoryLayout({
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
  return (
    <div
      className={`min-h-screen pb-6 ${theme?.container?.className || ""} ${itemCount > 0 ? "max-md:pb-[calc(9rem+env(safe-area-inset-bottom,0px))]" : ""}`}
      style={theme?.container?.style}
    >
      <div className={`mx-auto px-3 sm:px-4 ${theme?.shell || "max-w-7xl"}`}>

        {/* Split hero — cover left, info right on desktop */}
        <SplitHeroHeader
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

        <div id="osdoo-start-order">
          <HorizontalChipsNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />

          {/* Large story cards — full width, immersive */}
          <div className="mt-4 sm:grid sm:grid-cols-2 sm:gap-4">
            <BigStoryCards
              theme={theme}
              items={filteredMenuItems}
              categories={categories}
              activeCategory={activeCategory}
              restaurant={restaurant}
              isOpen={isOpen}
              getItemCartState={getItemCartState}
              onOpenItemModal={onOpenItemModal}
              onAddItem={onAddItem}
              onIncreaseItem={onIncreaseItem}
              onDecreaseItem={onDecreaseItem}
              onPreviewImage={onPreviewImage}
            />
          </div>
        </div>

        <MenuContactFooter restaurantName={restaurantName} contactCards={contactCards} socialLinks={socialLinks} theme={theme} />
      </div>

      <FloatingCartBar theme={theme} restaurant={restaurant} itemCount={itemCount} subtotal={subtotal} isShareView={isShareView} />
    </div>
  );
}
