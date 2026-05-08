import api from "./api";

export async function getBrands() {
  const response = await api.get("/brands");
  return Array.isArray(response?.data?.brands) ? response.data.brands : [];
}

export async function createBrand(payload) {
  const response = await api.post("/brands", payload);
  return response?.data;
}

export async function updateBrand(id, payload) {
  const response = await api.put(`/brands/${id}`, payload);
  return response?.data;
}

export async function deleteBrand(id) {
  const response = await api.delete(`/brands/${id}`);
  return response?.data;
}
