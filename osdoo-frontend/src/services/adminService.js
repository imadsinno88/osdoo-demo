import api from "./api";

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

export async function updateRestaurantPlan(id, plan) {
  const response = await api.patch(`/admin/restaurants/${id}/plan`, { plan });
  return response.data;
}
