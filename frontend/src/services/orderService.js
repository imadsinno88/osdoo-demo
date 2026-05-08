import api from "./api";

export async function getOrders(filters = {}) {
  const params = {};

  Object.entries(filters || {}).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    const stringValue = String(value).trim();
    if (stringValue === "") return;
    params[key] = stringValue;
  });

  const res = await api.get("/orders", { params });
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

export async function updateOrderDeliveryAssignment(id, payload = {}) {
  const body = {};
  if (Object.prototype.hasOwnProperty.call(payload, "assigned_driver_user_id")) {
    const uid = payload.assigned_driver_user_id;
    body.assigned_driver_user_id =
      uid === "" || uid === undefined || uid === null ? null : Number(uid);
  }
  if (payload.assigned_driver_name !== undefined) {
    body.assigned_driver_name = payload.assigned_driver_name;
  } else if (payload.name !== undefined) {
    body.assigned_driver_name = payload.name;
  }
  if (payload.assigned_driver_phone !== undefined) {
    body.assigned_driver_phone = payload.assigned_driver_phone;
  } else if (payload.phone !== undefined) {
    body.assigned_driver_phone = payload.phone;
  }

  const res = await api.patch(`/orders/${id}/delivery-assignment`, body);
  return res?.data?.order || null;
}
