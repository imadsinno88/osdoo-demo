import CenteredBrandHero from "../headers/CenteredBrandHero";
import AccordionItemsList from "../items/AccordionItemsList";
import FixedBottomCartBar from "../cart/FixedBottomCartBar";
import MenuContactFooter from "../shared/MenuContactFooter";

/**
 * CafeLayout — centered brand hero + accordion category sections + warm fixed cart bar.
 * Differentiator: no separate category nav — accordion headers ARE the navigation.
 */
export default function CafeLayout({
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
  openAccordion,
  setOpenAccordion,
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

        <CenteredBrandHero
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

        <div id="osdoo-start-order" className="mt-5">
          <AccordionItemsList
            theme={theme}
            items={filteredMenuItems}
            categories={categories}
            openAccordion={openAccordion}
            setOpenAccordion={setOpenAccordion}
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

        <MenuContactFooter restaurantName={restaurantName} contactCards={contactCards} socialLinks={socialLinks} theme={theme} />
      </div>

      <FixedBottomCartBar theme={theme} restaurant={restaurant} itemCount={itemCount} subtotal={subtotal} isShareView={isShareView} />
    </div>
  );
}
