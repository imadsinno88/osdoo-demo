import FullCoverHeader from "../headers/FullCoverHeader";
import HorizontalChipsNav from "../categories/HorizontalChipsNav";
import GridItemCards from "../items/GridItemCards";
import FloatingCartBar from "../cart/FloatingCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * DarkPremiumLayout — cinematic dark cover + chip nav + glass-morphism grid + floating dark cart.
 * Differentiator: glass-card effect + true dark environment everywhere.
 */
export default function DarkPremiumLayout({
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

        {/* Cinematic cover — dark overlay, logo below */}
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

        <div id="osdoo-start-order">
          {/* Dark chip nav */}
          <HorizontalChipsNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />

          {/* Glass-morphism grid */}
          <div className="mt-4">
            <GridItemCards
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
