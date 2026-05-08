import PublicTopBar from "../public/PublicTopBar";
import ShareModeButton from "../public/ShareModeButton";
import StorefrontBrandBlock from "../public/StorefrontBrandBlock";

/**
 * Sticky shop chrome: shared PublicTopBar (search + cart) then brand block.
 * Replaces the old single-file header; keeps the same data props as before.
 */
export default function GroceryHeader({
  modeLabel = "Grocery",
  searchPlaceholder = "Search groceries",
  shopName,
  shopLogo,
  subtitle,
  cartItemCount = 0,
  onOpenCart,
  searchValue = "",
  onSearchChange,
  /** Hide header cart on small screens when marketplace shell provides the cart icon. */
  hideCartOnMobile = false,
  isVerified = false,
  hasStories = false,
  onLogoClick,
}) {
  return (
    <header className="sticky top-0 z-30 max-md:top-[var(--mobile-market-topbar-h)] border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75 md:top-0">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <StorefrontBrandBlock
          modeLabel={modeLabel}
          shopName={shopName}
          shopLogo={shopLogo}
          subtitle={subtitle}
          isVerified={isVerified}
          hasStories={hasStories}
          onLogoClick={onLogoClick}
        />
        <PublicTopBar
          embedded
          backTo={null}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          searchPlaceholder={searchPlaceholder}
          cartItemCount={cartItemCount}
          onOpenCart={onOpenCart}
          hideCartOnMobile={hideCartOnMobile}
          shareButton={<ShareModeButton title="Share this shop" matchCartButton />}
        />
      </div>
    </header>
  );
}
