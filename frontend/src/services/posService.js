import api from "./api";

/**
 * POS Phase 1 — owner-side order creation.
 *
 * Thin wrapper over the shared axios instance (`withCredentials: true`),
 * so the HttpOnly `auth_token` cookie rides along and the existing
 * Sanctum + cookie-to-bearer middleware authenticates the request.
 * Multi-restaurant scoping is enforced server-side in PosOrderController
 * via `resolveRestaurantId($request->user())`.
 *
 * Expected payload shape (Step 3):
 * {
 *   items: [
 *     { id: <item_id>, quantity: <int>, selected_options: [] }
 *   ],
 *   payment_method: "cash",
 *   payment_status: "paid" | "unpaid",
 *   cash_received?: <number>,
 *   table_label?: <string>,
 *   notes?: <string>
 * }
 *
 * Returns the parsed JSON response:
 *   { success, message, order }
 *
 * Throws on non-2xx; callers are expected to read
 * err?.response?.data?.message for user-facing text.
 */
export async function createPosOrder(payload) {
  const response = await api.post("/pos/orders", payload);
  return response?.data ?? {};
}

/**
 * POS Phase 1 (Step 4) — fetch option groups for a single item.
 *
 * Reuses the existing authenticated endpoint registered in
 * routes/api.php (line: `Route::get('/items/{itemId}/option-groups', ...)`).
 * The backend controller `OptionGroupController::itemGroups` already
 * enforces restaurant isolation via `resolveRestaurantId($user)`, so
 * no backend change is needed for POS modifiers.
 *
 * Response shape:
 *   {
 *     success: true,
 *     currency: "USD",
 *     item: {...},
 *     groups: [
 *       { id, name, is_required, min_select, max_select,
 *         options: [{ id, name, price, group_id }] }
 *     ]
 *   }
 */
export async function getItemOptionGroups(itemId) {
  const response = await api.get(`/items/${itemId}/option-groups`);
  return response?.data ?? {};
}

export async function searchPosCustomersByPhone(phone) {
  const query = String(phone || "").trim();
  if (!query) return [];
  const response = await api.get("/customers", {
    params: { search: query },
  });

  const customers = Array.isArray(response?.data?.customers)
    ? response.data.customers
    : [];

  return customers;
}

export async function createPosCustomer(payload) {
  const response = await api.post("/customers", payload);
  return response?.data ?? {};
}

export async function getPosTables() {
  const response = await api.get("/pos/tables");
  return response?.data ?? {};
}

export async function createPosTable(payload) {
  const response = await api.post("/pos/tables", payload);
  return response?.data ?? {};
}

export async function savePosTableSession(payload) {
  const response = await api.post("/pos/table-sessions", payload);
  return response?.data ?? {};
}

export async function getPosTableSession(id) {
  const response = await api.get(`/pos/table-sessions/${id}`);
  return response?.data ?? {};
}

export async function payPosTableSession(id, payload = {}) {
  const response = await api.post(`/pos/table-sessions/${id}/pay`, payload);
  return response?.data ?? {};
}

export async function cancelPosTableSession(id) {
  const response = await api.patch(`/pos/table-sessions/${id}/cancel`);
  return response?.data ?? {};
}

export default {
  createPosOrder,
  getItemOptionGroups,
  searchPosCustomersByPhone,
  createPosCustomer,
  getPosTables,
  createPosTable,
  savePosTableSession,
  getPosTableSession,
  payPosTableSession,
  cancelPosTableSession,
};
