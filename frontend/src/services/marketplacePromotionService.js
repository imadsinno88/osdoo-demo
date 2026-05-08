import api from "./api";

function normalizePromotions(response) {
  return Array.isArray(response?.data?.promotions) ? response.data.promotions : [];
}

export async function getMarketplacePromotions() {
  const response = await api.get("/marketplace-promotions");
  return normalizePromotions(response);
}

export async function createMarketplacePromotion(payload) {
  const response = await api.post("/marketplace-promotions", payload);
  return response?.data;
}

export async function updateMarketplacePromotion(id, payload) {
  const response = await api.put(`/marketplace-promotions/${id}`, payload);
  return response?.data;
}

export async function deleteMarketplacePromotion(id) {
  const response = await api.delete(`/marketplace-promotions/${id}`);
  return response?.data;
}
