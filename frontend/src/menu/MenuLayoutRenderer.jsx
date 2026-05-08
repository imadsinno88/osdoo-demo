import ModernLayout from "./layouts/ModernLayout";
import FastFoodLayout from "./layouts/FastFoodLayout";
import CafeLayout from "./layouts/CafeLayout";
import DarkPremiumLayout from "./layouts/DarkPremiumLayout";
import BrandStoryLayout from "./layouts/BrandStoryLayout";
import MadoLayout from "./layouts/MadoLayout";

const LAYOUT_MAP = {
  modern: ModernLayout,
  fast_food: FastFoodLayout,
  cafe: CafeLayout,
  dark_premium: DarkPremiumLayout,
  brand_story: BrandStoryLayout,
  mado: MadoLayout,
};

export const NEW_LAYOUT_TEMPLATES = Object.keys(LAYOUT_MAP);

export default function MenuLayoutRenderer({ template, fallback: Fallback, ...props }) {
  const Layout = LAYOUT_MAP[template];
  if (Layout) return <Layout {...props} />;
  if (Fallback) return <Fallback {...props} />;
  return null;
}
