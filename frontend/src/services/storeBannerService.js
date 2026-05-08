import api from "./api";

function normalizeBanners(response) {
  return Array.isArray(response?.data?.banners) ? response.data.banners : [];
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

export async function getStoreBanners() {
  const response = await api.get("/store-banners");
  return normalizeBanners(response);
}

export async function getPublicStoreBanners(slug) {
  const response = await api.get(`/public/store-banners/${slug}`);
  return normalizeBanners(response);
}

export async function createStoreBanner(payload) {
  const response = await api.post("/store-banners", toMultipartPayload(payload));
  return response?.data;
}

export async function updateStoreBanner(id, payload) {
  const response = await api.post(
    `/store-banners/${id}?_method=PUT`,
    toMultipartPayload(payload)
  );
  return response?.data;
}

export async function deleteStoreBanner(id) {
  const response = await api.delete(`/store-banners/${id}`);
  return response?.data;
}
