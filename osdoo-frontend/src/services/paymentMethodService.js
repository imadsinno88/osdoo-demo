import api from "./api";

function normalizeOutgoingType(type) {
  const value = String(type || "").trim().toLowerCase();

  if (
    [
      "monty_pay",
      "montypay",
      "tap",
      "tap_payments",
      "tap payments",
      "stripe",
      "gateway",
      "online_card",
      "online-card",
      "card_gateway",
      "card",
    ].includes(value)
  ) {
    return "card";
  }

  if (["whish", "whish money", "whish_money"].includes(value)) {
    return "whish_money";
  }

  if (["cod", "cash", "cash_on_delivery", "cash on delivery"].includes(value)) {
    return "cod";
  }

  if (["manual", "traditional", "bank", "bank_transfer"].includes(value)) {
    return "manual";
  }

  return "manual";
}

export async function getPaymentMethods() {
  const response = await api.get("/payment-methods");
  return response.data?.payment_methods || [];
}

export async function createPaymentMethod(data) {
  const payload = {
    name: data.name || "",
    type: normalizeOutgoingType(data.type),
    is_active: Boolean(data.is_active),
    phone: data.phone || "",
    account_name: data.account_name || "",
    account_number: data.account_number || "",
    instructions: data.instructions || "",
    payment_link: data.payment_link || "",
    sort_order: Number(data.sort_order ?? 0),
  };

  const response = await api.post("/payment-methods", payload);
  return response.data?.payment_method || response.data || null;
}

export async function updatePaymentMethod(id, data) {
  const payload = {
    name: data.name || "",
    type: normalizeOutgoingType(data.type),
    is_active: Boolean(data.is_active),
    phone: data.phone || "",
    account_name: data.account_name || "",
    account_number: data.account_number || "",
    instructions: data.instructions || "",
    payment_link: data.payment_link || "",
    sort_order: Number(data.sort_order ?? 0),
  };

  const response = await api.put(`/payment-methods/${id}`, payload);
  return response.data?.payment_method || response.data || null;
}

export async function deletePaymentMethod(id) {
  const response = await api.delete(`/payment-methods/${id}`);
  return response.data || null;
}