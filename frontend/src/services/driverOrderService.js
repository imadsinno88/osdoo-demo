import api from "./api";

export async function getDriverOverview() {
  const res = await api.get("/driver/overview");
  const d = res?.data || {};
  return {
    active_orders: Array.isArray(d.active_orders) ? d.active_orders : [],
    completed_orders: Array.isArray(d.completed_orders) ? d.completed_orders : [],
    earnings: d.earnings || null,
  };
}

export async function getDriverOrders() {
  const res = await api.get("/driver/orders");
  return Array.isArray(res?.data?.orders) ? res.data.orders : [];
}

export async function updateDriverOrderStatus(orderId, status) {
  const res = await api.patch(`/driver/orders/${orderId}/status`, {
    status,
  });
  return res?.data?.order || null;
}

export async function acceptDriverOrderAssignment(orderId) {
  const res = await api.post(
    `/driver/orders/${orderId}/assignment/accept`
  );
  return res?.data?.order || null;
}

export async function rejectDriverOrderAssignment(orderId) {
  const res = await api.post(
    `/driver/orders/${orderId}/assignment/reject`
  );
  return res?.data?.order || null;
}

export async function skipDriverOrderAssignment(orderId) {
  const res = await api.post(
    `/driver/orders/${orderId}/assignment/skip`
  );
  return res?.data?.order || null;
}

/** Coarse location for smart dispatch (PATCH /driver/location). */
export async function updateDriverLocation(currentLat, currentLng) {
  const res = await api.patch("/driver/location", {
    current_lat: currentLat,
    current_lng: currentLng,
  });
  return res?.data || null;
}
