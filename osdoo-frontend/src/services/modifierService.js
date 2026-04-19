import api from "./api";

export async function getOptionGroups() {
  const response = await api.get("/option-groups");
  return response.data;
}

export async function createOptionGroup(payload) {
  const response = await api.post("/option-groups", payload);
  return response.data;
}

export async function updateOptionGroup(groupId, payload) {
  const response = await api.put(`/option-groups/${groupId}`, payload);
  return response.data;
}

export async function deleteOptionGroup(groupId) {
  const response = await api.delete(`/option-groups/${groupId}`);
  return response.data;
}

export async function createOption(payload) {
  const response = await api.post("/options", payload);
  return response.data;
}

export async function updateOption(optionId, payload) {
  const response = await api.put(`/options/${optionId}`, payload);
  return response.data;
}

export async function deleteOption(optionId) {
  const response = await api.delete(`/options/${optionId}`);
  return response.data;
}

export async function attachGroupsToItem(itemId, payload) {
  const response = await api.post(`/items/${itemId}/option-groups`, payload);
  return response.data;
}

export async function getItems() {
  const response = await api.get("/items");
  return response.data;
}