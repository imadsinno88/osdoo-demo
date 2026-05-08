/**
 * Frontend category taxonomy for the public marketplace page.
 *
 * The backend does not currently expose an explicit per-listing "food category"
 * (burger / pizza / chicken), so food tiles rely on a conservative keyword
 * match over listing name + description. Type-based categories ("grocery",
 * "shops") use backend business mode through decorated listing meta.
 */
export const MARKETPLACE_CATEGORIES = [
  {
    id: "all",
    label: "All",
    iconName: "menu",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/all.webp",
    type: null,
  },
  {
    id: "burger",
    label: "Burger",
    iconName: "receipt",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/burger.webp",
    type: "food",
    keywords: ["burger", "burgers", "beef burger", "chicken burger"],
  },
  {
    id: "pizza",
    label: "Pizza",
    iconName: "menu",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/pizza.webp",
    type: "food",
    keywords: ["pizza", "pizzeria"],
  },
  {
    id: "chicken",
    label: "Chicken",
    iconName: "store",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/chicken.webp",
    type: "food",
    keywords: ["chicken", "fried chicken", "grill chicken"],
  },
  {
    id: "grocery",
    label: "Grocery",
    iconName: "store",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/grocery.webp",
    type: "grocery",
  },
  {
    id: "shops",
    label: "Shops / Stores",
    iconName: "chart",
    customImage: null,
    fallbackImage: "/images/marketplace/categories/shops.webp",
    type: "store",
  },
];

const CATEGORY_BY_ID = MARKETPLACE_CATEGORIES.reduce((acc, category) => {
  acc[category.id] = category;
  return acc;
}, {});

export function getMarketplaceCategory(id) {
  return CATEGORY_BY_ID[id] || CATEGORY_BY_ID.all;
}

function buildRestaurantHaystack(restaurant) {
  if (!restaurant) return "";
  const name = String(restaurant.name || "");
  const description = String(restaurant.description || "");
  const categoryText = String(
    restaurant.category_name || restaurant.category || restaurant.menu_category || ""
  );
  return `${name} ${description} ${categoryText}`.toLowerCase();
}

export function matchesMarketplaceCategory(restaurant, meta, categoryId) {
  const category = getMarketplaceCategory(categoryId);

  if (!category || category.id === "all") {
    return true;
  }

  if (category.id === "grocery") {
    const type = meta?.type;
    return type === "grocery" || type === "hybrid";
  }

  if (category.id === "shops") {
    const type = meta?.type;
    return type === "store";
  }

  if (category.type === "food") {
    const type = meta?.type;
    if (type === "grocery" || type === "store") return false;
  }

  const keywords = Array.isArray(category.keywords) ? category.keywords : [];
  if (keywords.length === 0) {
    return true;
  }

  const haystack = buildRestaurantHaystack(restaurant);
  return keywords.some((keyword) =>
    haystack.includes(String(keyword).toLowerCase())
  );
}
