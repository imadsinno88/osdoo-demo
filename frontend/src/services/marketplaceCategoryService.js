import api from "./api";

function normalizeTree(response) {
  return Array.isArray(response?.data?.categories) ? response.data.categories : [];
}

function normalizeFlat(response) {
  return Array.isArray(response?.data?.flat_categories)
    ? response.data.flat_categories
    : [];
}

function toMultipartPayload(payload = {}) {
  const formData = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) {
      return;
    }

    if (value === null) {
      formData.append(key, "");
      return;
    }

    if (value instanceof File) {
      formData.append(key, value);
      return;
    }

    if (typeof value === "boolean") {
      formData.append(key, value ? "1" : "0");
      return;
    }

    formData.append(key, String(value));
  });

  return formData;
}

export async function getMarketplaceCategories() {
  const response = await api.get("/marketplace-categories");
  return {
    categories: normalizeTree(response),
    flatCategories: normalizeFlat(response),
  };
}

export async function getPublicMarketplaceCategories(slug) {
  const response = await api.get(`/public/marketplace-categories/${slug}`);
  return {
    categories: normalizeTree(response),
    flatCategories: normalizeFlat(response),
  };
}

export async function createMarketplaceCategory(payload) {
  const response = await api.post(
    "/marketplace-categories",
    toMultipartPayload(payload)
  );
  return response.data;
}

export async function updateMarketplaceCategory(id, payload) {
  const response = await api.post(
    `/marketplace-categories/${id}?_method=PUT`,
    toMultipartPayload(payload)
  );
  return response.data;
}

export async function deleteMarketplaceCategory(id) {
  const response = await api.delete(`/marketplace-categories/${id}`);
  return response.data;
}

export async function getAdminMarketplaceCategories() {
  const response = await api.get("/admin/marketplace-categories");
  return {
    categories: normalizeTree(response),
    flatCategories: normalizeFlat(response),
  };
}

export async function createAdminMarketplaceCategory(payload) {
  const response = await api.post(
    "/admin/marketplace-categories",
    toMultipartPayload(payload)
  );
  return response.data;
}

export async function updateAdminMarketplaceCategory(id, payload) {
  const response = await api.post(
    `/admin/marketplace-categories/${id}?_method=PUT`,
    toMultipartPayload(payload)
  );
  return response.data;
}

export async function deleteAdminMarketplaceCategory(id) {
  const response = await api.delete(`/admin/marketplace-categories/${id}`);
  return response.data;
}
