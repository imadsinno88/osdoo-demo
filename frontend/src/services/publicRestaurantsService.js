import api from "./api";

function normalizeRestaurantsResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.restaurants)) return data.restaurants;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.restaurants)) return data.data.restaurants;
  return [];
}

export async function getPublicRestaurants() {
  const response = await api.get("/public/restaurants");
  return normalizeRestaurantsResponse(response.data);
}