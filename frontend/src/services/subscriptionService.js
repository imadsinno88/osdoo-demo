import api from "./api";

/**
 * Coerce any supported API shape into a plans array. Handles:
 * - plans[], { plans: [] }, { data: [] | { plans: [] } }, bare arrays.
 */
export function plansArrayFromApiResponseData(responseData) {
  const d = responseData;

  if (d == null) {
    return [];
  }

  if (Array.isArray(d)) {
    return d;
  }

  if (Array.isArray(d.plans)) {
    return d.plans;
  }

  if (d.data != null) {
    if (Array.isArray(d.data)) {
      return d.data;
    }
    if (typeof d.data === "object" && Array.isArray(d.data.plans)) {
      return d.data.plans;
    }
  }

  return [];
}

/** Normalizes a Plan model row for the UI. `features` remains a plain object (JSON) on the server. */
export function normalizePlan(plan) {
  return {
    id: plan?.id,
    name: String(plan?.name || "").trim(),
    price: Number(plan?.price || 0),
    currency: String(plan?.currency || "").trim().toUpperCase() || null,
    duration_days: Number(plan?.duration_days || 0),
    features:
      plan?.features && typeof plan.features === "object"
        ? plan.features
        : {},
    is_active: plan?.is_active !== false,
  };
}

export async function getAdminPlans() {
  const response = await api.get("/admin/plans");
  return plansArrayFromApiResponseData(response.data).map(normalizePlan);
}

export async function getPublicPlans() {
  const response = await api.get("/public/plans");
  return plansArrayFromApiResponseData(response.data).map(normalizePlan);
}

export async function createPlan(payload) {
  const response = await api.post("/admin/plans", payload);
  return response.data;
}

export async function updatePlan(id, payload) {
  const response = await api.put(`/admin/plans/${id}`, payload);
  return response.data;
}

export async function deletePlan(id) {
  const response = await api.delete(`/admin/plans/${id}`);
  return response.data;
}

export async function getAvailablePlans() {
  const response = await api.get("/restaurant/plans");
  return plansArrayFromApiResponseData(response.data).map(normalizePlan);
}

export async function getCurrentSubscription() {
  const response = await api.get("/restaurant/subscription");
  return response.data;
}

export async function subscribeToPlan(planId) {
  const response = await api.post("/restaurant/subscribe", { plan_id: planId });
  return response.data;
}

export async function createStripeCheckoutSession(planId, restaurantId = null) {
  const payload = { plan_id: planId };

  if (restaurantId) {
    payload.restaurant_id = restaurantId;
  }

  const response = await api.post("/stripe/create-checkout-session", payload);
  return response.data;
}

export async function cancelSubscriptionAutoRenew() {
  const response = await api.post("/restaurant/subscription/cancel-auto-renew");
  return response.data;
}
