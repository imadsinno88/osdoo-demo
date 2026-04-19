/**
 * Single source of truth for menu template ids and dashboard labels.
 * Keep aligned with backend validation (`SettingController`, `PublicMenuController`).
 */
export const MENU_TEMPLATES = [
  { value: "modern", label: "Modern" },
  { value: "minimal", label: "Minimal" },
  { value: "cards", label: "Cards" },
  { value: "compact", label: "Compact" },
  { value: "bold", label: "Bold" },
  { value: "elegant", label: "Elegant" },
  { value: "dark_premium", label: "Dark Premium (Always Dark)" },
  { value: "fast_food", label: "Fast Food" },
  { value: "cafe", label: "Cafe" },
  { value: "brand_story", label: "Brand Story" },
  { value: "mado", label: "Mado" },
];

export const MENU_TEMPLATE_VALUES = MENU_TEMPLATES.map((t) => t.value);
