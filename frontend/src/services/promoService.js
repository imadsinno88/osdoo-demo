import api from "./api";

/**
 * Validate & preview a grocery promo code.
 *
 * Calls the public, rate-limited backend endpoint:
 *
 *     POST /api/promo/apply
 *
 * The backend resolves the restaurant by `slug`, enforces
 * active/expiry/usage/min_order rules, and returns the computed
 * discount and final_total for the provided `subtotal`. It does NOT
 * mutate the promo's `used_count` — this call is strictly a preview
 * so it's safe to invoke as the customer types / retries.
 *
 * On validation failure the backend returns HTTP 422 with a
 * human-readable `message`. We re-throw so callers can surface it
 * verbatim in the checkout UI.
 *
 * @param {Object}  params
 * @param {string}  params.code      — raw user input; backend normalises.
 * @param {string}  params.slug      — shop slug (from /shop/:slug).
 * @param {number}  params.subtotal  — pre-discount item subtotal only.
 * @returns {Promise<Object>}         — { success, code, type, value,
 *                                        subtotal, discount, final_total,
 *                                        ... }
 */
export async function applyPromoCode({ code, slug, subtotal }) {
  const response = await api.post("/promo/apply", {
    code,
    slug,
    subtotal,
  });
  return response.data;
}
