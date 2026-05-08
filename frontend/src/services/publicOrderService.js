import api from "./api";

export async function lookupOrdersByPhone(phone, orderLast4) {
  const response = await api.get("/public/orders/lookup", {
    params: { phone, order_last4: orderLast4 },
  });

  const orders = Array.isArray(response?.data?.orders)
    ? response.data.orders
    : [];

  return {
    success: response?.data?.success !== false,
    orders,
    message: String(response?.data?.message || ""),
  };
}

