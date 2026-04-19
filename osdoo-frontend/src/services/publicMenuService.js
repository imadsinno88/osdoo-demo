import api from "./api";

export async function getPublicMenu(slug) {
  const response = await api.get(`/public/menu/${slug}`);
  return response.data;
}

export async function submitPublicOrder(slug, payload) {
  const response = await api.post(`/public/orders/${slug}`, payload);
  return response.data;
}