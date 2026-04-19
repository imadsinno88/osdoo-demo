import api from "./api";

export async function getOrders() {
  const res = await api.get("/orders");
  return Array.isArray(res?.data?.orders) ? res.data.orders : [];
}

export async function getOrderDetails(id) {
  const res = await api.get(`/orders/${id}`);
  const order = res?.data?.order || null;

  return {
    order,
    items: Array.isArray(order?.items) ? order.items : [],
  };
}

export async function updateOrderStatus(id, status) {
  const res = await api.patch(`/orders/${id}/status`, {
    status,
  });

  return res?.data?.order || null;
}