import api from "./api";

export async function getRestaurantQrData() {
  const response = await api.get("/restaurant/qr-data");

  return {
    restaurant: response.data?.restaurant || null,
    menuUrl: response.data?.menu_url || "",
    tables: Array.isArray(response.data?.tables) ? response.data.tables : [],
  };
}