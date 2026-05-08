import api from "./api";

export async function getAccountProfile() {
  const { data } = await api.get("/account/profile");
  return data;
}

/** PATCH /account/profile — customer-only (phone, etc.). */
export async function patchAccountProfile(payload) {
  const { data } = await api.patch("/account/profile", payload);
  return data;
}

export async function getAccountOrders() {
  const { data } = await api.get("/account/orders");
  return data;
}

export async function getAccountOrder(id) {
  const { data } = await api.get(`/account/orders/${id}`);
  return data;
}

export async function getAccountAddresses() {
  const { data } = await api.get("/account/addresses");
  return data;
}

export async function createAddress(payload) {
  const { data } = await api.post("/addresses", payload);
  return data;
}

export async function updateAddress(id, payload) {
  try {
    const { data } = await api.patch(`/addresses/${id}`, payload);
    return data;
  } catch (error) {
    if (error?.response?.status === 405 || error?.response?.status === 404) {
      const { data } = await api.put(`/addresses/${id}`, payload);
      return data;
    }
    throw error;
  }
}

export async function deleteAddress(id) {
  const { data } = await api.delete(`/addresses/${id}`);
  return data;
}
