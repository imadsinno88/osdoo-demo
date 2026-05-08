import api from "./api";

export async function getItems() {
  const res = await api.get("/items");
  return Array.isArray(res?.data?.items) ? res.data.items : [];
}

export async function createItem(data) {
  const res = await api.post("/items", data);
  return res.data;
}

export async function deleteItem(id) {
  const res = await api.delete(`/items/${id}`);
  return res.data;
}