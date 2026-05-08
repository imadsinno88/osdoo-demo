import api from "./api";
import { normalizePlan, plansArrayFromApiResponseData } from "./subscriptionService";

/**
 * Super Admin — subscription plans. Resilient to `response.data` shape changes.
 */
export async function getPlans() {
  const response = await api.get("/admin/plans");
  const list = plansArrayFromApiResponseData(response.data);
  return list.map(normalizePlan);
}

export async function getAdminSummary() {
  const response = await api.get("/admin/summary");
  return response.data;
}

export async function getAdminAnalytics() {
  const response = await api.get("/admin/analytics");
  return response.data;
}

export async function getAdminRestaurants() {
  const response = await api.get("/admin/restaurants");
  return Array.isArray(response?.data?.restaurants)
    ? response.data.restaurants
    : [];
}

export async function getAdminRestaurantDetails(id) {
  const response = await api.get(`/admin/restaurants/${id}`);
  return response.data;
}

export async function createRestaurant(payload) {
  const response = await api.post("/admin/restaurants", payload);
  return response.data;
}

export async function updateRestaurant(id, payload) {
  const response = await api.put(`/admin/restaurants/${id}`, payload);
  return response.data;
}

export async function deleteRestaurant(id) {
  const response = await api.delete(`/admin/restaurants/${id}`);
  return response.data;
}

export async function toggleRestaurant(id) {
  const response = await api.patch(`/admin/restaurants/${id}/toggle`);
  return response.data;
}

export async function verifyRestaurant(id) {
  const response = await api.patch(`/admin/restaurants/${id}/verify`);
  return response.data;
}

export async function updateRestaurantApproval(id, approvalStatus) {
  const response = await api.patch(`/admin/restaurants/${id}/approval`, {
    approval_status: approvalStatus,
  });
  return response.data;
}

/** Assigns a subscription plan to a business (creates a new active subscription). */
export async function updateRestaurantPlan(restaurantId, planId) {
  const response = await api.patch(`/admin/restaurants/${restaurantId}/plan`, {
    plan_id: planId,
  });
  return response.data;
}

/**
 * Super Admin — dedicated marketplace-flags endpoint.
 *
 * Accepts a partial payload: any combination of `is_featured`,
 * `is_sponsored`, `listing_priority`, `featured_until`,
 * `sponsored_until`, `is_verified`. Missing keys are ignored on
 * the backend so this is safe for single-toggle quick actions.
 */
export async function updateRestaurantMarketplaceFlags(id, payload) {
  const response = await api.patch(
    `/admin/restaurants/${id}/marketplace-flags`,
    payload
  );
  return response.data;
}

/**
 * Per-business product feature flags (highest priority over the assigned plan).
 * @param {{ feature_overrides: Record<string, boolean> | null }} payload
 */
export async function updateRestaurantFeatureOverrides(id, payload) {
  const response = await api.patch(
    `/admin/restaurants/${id}/feature-overrides`,
    payload
  );
  return response.data;
}

export async function updateAdminStoreBannerStatus(
  restaurantId,
  bannerId,
  isActive
) {
  const response = await api.patch(
    `/admin/restaurants/${restaurantId}/store-banners/${bannerId}`,
    { is_active: Boolean(isActive) }
  );
  return response.data;
}

export async function updateAdminStoreSectionStatus(
  restaurantId,
  sectionId,
  isActive
) {
  const response = await api.patch(
    `/admin/restaurants/${restaurantId}/store-sections/${sectionId}`,
    { is_active: Boolean(isActive) }
  );
  return response.data;
}
