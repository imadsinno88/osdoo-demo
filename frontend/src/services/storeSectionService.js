import api from "./api";

function normalizeSections(response) {
  return Array.isArray(response?.data?.sections) ? response.data.sections : [];
}

export async function getStoreSections() {
  const response = await api.get("/store/sections");
  return normalizeSections(response);
}

export async function getPublicStoreSections(slug) {
  const response = await api.get(`/public/store/${slug}/sections`);
  return normalizeSections(response);
}

export async function createStoreSection(payload) {
  const response = await api.post("/store/sections", payload);
  return response?.data;
}

export async function updateStoreSection(id, payload) {
  const response = await api.put(`/store/sections/${id}`, payload);
  return response?.data;
}

export async function deleteStoreSection(id) {
  const response = await api.delete(`/store/sections/${id}`);
  return response?.data;
}
