import api from "./api";

/**
 * Promo Codes — owner dashboard service (restaurant-scoped CRUD).
 *
 * All requests go through the authenticated axios instance, so the
 * backend resolves the current user's `restaurant_id` and no tenant
 * ID is ever leaked into the client contract.
 *
 * Backend contract (all endpoints return `{ success, ... }`):
 *
 *   GET    /promo-codes                 -> { promo_codes: [...] }
 *   POST   /promo-codes                 -> { promo_code: {...} }
 *   GET    /promo-codes/:id             -> { promo_code: {...} }
 *   PUT    /promo-codes/:id             -> { promo_code: {...} }
 *   PATCH  /promo-codes/:id/toggle      -> { promo_code: {...} }
 *   DELETE /promo-codes/:id             -> { message }
 */

export async function listPromoCodes() {
  const response = await api.get("/promo-codes");
  return response.data ?? { success: true, promo_codes: [] };
}

export async function createPromoCode(payload) {
  const response = await api.post("/promo-codes", payload);
  return response.data?.promo_code || null;
}

export async function updatePromoCode(id, payload) {
  const response = await api.put(`/promo-codes/${id}`, payload);
  return response.data?.promo_code || null;
}

export async function togglePromoCode(id, isActive) {
  const response = await api.patch(`/promo-codes/${id}/toggle`, {
    is_active: typeof isActive === "boolean" ? isActive : undefined,
  });
  return response.data?.promo_code || null;
}

export async function deletePromoCode(id) {
  const response = await api.delete(`/promo-codes/${id}`);
  return response.data || { success: true };
}
