const HYBRID_SUBMODE_KEY = "osdoo.pos.hybridSubMode";

/**
 * @param {string|number|undefined} restaurantId
 * @returns {"food"|"retail"}
 */
export function getHybridPosSubmode(restaurantId) {
  if (restaurantId == null) return "food";
  try {
    const v = sessionStorage.getItem(`${HYBRID_SUBMODE_KEY}.${restaurantId}`);
    if (v === "retail" || v === "food") return v;
  } catch {
    // private mode
  }
  return "food";
}

/**
 * @param {string|number|undefined} restaurantId
 * @param {"food"|"retail"} mode
 */
export function setHybridPosSubmode(restaurantId, mode) {
  if (restaurantId == null) return;
  if (mode !== "food" && mode !== "retail") return;
  try {
    sessionStorage.setItem(`${HYBRID_SUBMODE_KEY}.${restaurantId}`, mode);
  } catch {
    // ignore
  }
}

/**
 * Normalizes `option_groups_count` from the items API.
 *
 * Fallback / legacy rules:
 * - `undefined` / `null` → `null` (**unknown** — pre–withCount clients or cached payloads)
 * - Non-finite or negative after `Number()` → `null` (unknown, safe default)
 * - Integer ≥ 0 → that number
 *
 * Hybrid **Food** list includes **unknown** (treats legacy menu items as food-side until counts exist).
 * Hybrid **Retail** list includes only explicit **0** (known retail SKUs with no groups).
 * Unknown items are never duplicated into Retail, so food + retail views stay disjoint.
 */
export function parseOptionGroupsCount(item) {
  if (!item || typeof item !== "object") return null;
  const c = item.option_groups_count;
  if (c === undefined || c === null) return null;
  const n = Number(c);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.trunc(n);
}

/**
 * Hybrid POS: split menu (items with ≥1 option group) vs retail SKUs (0 groups).
 * `option_groups_count` is provided by `GET /api/items` (withCount on the server).
 */
export function filterCatalogForHybridPos(items, channel) {
  if (!Array.isArray(items)) return [];
  if (channel === "food") {
    return items.filter((item) => {
      const p = parseOptionGroupsCount(item);
      if (p === null) return true;
      return p > 0;
    });
  }
  return items.filter((item) => {
    const p = parseOptionGroupsCount(item);
    if (p === null) return false;
    return p === 0;
  });
}

/**
 * @param {object[]} catalogItems
 * @param {object[]|undefined} categories
 */
export function buildPosCategoryCounts(catalogItems, categories) {
  const list = Array.isArray(catalogItems) ? catalogItems : [];
  const counts = { all: list.length };
  (categories || []).forEach((cat) => {
    const id = Number(cat?.id);
    if (!Number.isFinite(id)) return;
    counts[id] = list.filter((i) => Number(i?.category_id) === id).length;
  });
  return counts;
}
