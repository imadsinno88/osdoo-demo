import api from "./api";

export async function listRestaurantDrivers() {
  const res = await api.get("/restaurant/drivers");
  return {
    currency: res?.data?.currency ?? null,
    drivers: Array.isArray(res?.data?.drivers) ? res.data.drivers : [],
  };
}

export async function createRestaurantDriver(body) {
  const res = await api.post("/restaurant/drivers", body);
  return res?.data?.driver || null;
}

export async function updateRestaurantDriver(id, body) {
  const res = await api.patch(`/restaurant/drivers/${id}`, body);
  return res?.data?.driver || null;
}

export async function deleteRestaurantDriver(id) {
  const res = await api.delete(`/restaurant/drivers/${id}`);
  return res?.data || null;
}
