import api from "./api";

export async function createCheckoutSession(orderId, orderNumber = null) {
  const res = await api.post("/public/checkout/session", {
    order_id: orderId,
    order_number: orderNumber,
  });

  return res.data;
}
