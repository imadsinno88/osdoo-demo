import CompactTopBarHeader from "../headers/CompactTopBarHeader";
import SpeedTabsNav from "../categories/SpeedTabsNav";
import ListRowItems from "../items/ListRowItems";
import FixedBottomCartBar from "../cart/FixedBottomCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * FastFoodLayout — compact header + speed tabs + right-image list rows + full-width cart bar.
 * Differentiator: image-on-right rows (Toters/Uber Eats style), fast scanning UX.
 */
export default function FastFoodLayout({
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
      className={`min-h-screen pb-6 ${theme?.container?.className || ""} ${itemCount > 0 ? "max-md:pb-[calc(8rem+env(safe-area-inset-bottom,0px))]" : ""}`}
      style={theme?.container?.style}
    >
      <div className={`mx-auto px-3 sm:px-4 ${theme?.shell || "max-w-6xl"}`}>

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

        <div id="osdoo-start-order">
          <SpeedTabsNav theme={theme} categories={categories} activeCategory={activeCategory} onCategoryChange={onCategoryChange} />

          <div className="mt-3">
            <ListRowItems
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

      <FixedBottomCartBar theme={theme} restaurant={restaurant} itemCount={itemCount} subtotal={subtotal} isShareView={isShareView} />
    </div>
  );
}
