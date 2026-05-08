import api from "./api";

function normalizeIncomingSettings(settings = {}) {
  return {
    cash: Boolean(settings.cash ?? true),
    whish_money: Boolean(settings.whish_money ?? false),
    monty_pay: Boolean(settings.monty_pay ?? false),
    montypay_enabled: Boolean(settings.montypay_enabled ?? false),

    montypay_merchant_id: settings.montypay_merchant_id ?? "",
    montypay_api_key: settings.montypay_api_key ?? "",
    montypay_webhook_secret: settings.montypay_webhook_secret ?? "",
  };
}

function normalizeOutgoingPayload(payload = {}) {
  return {
    cash: Boolean(payload.cash ?? false),
    whish_money: Boolean(payload.whish_money ?? false),

    // monty_pay = show card payment in UI
    // montypay_enabled = real MontyPay integration enabled
    monty_pay: Boolean(payload.monty_pay ?? false),
    montypay_enabled: Boolean(payload.montypay_enabled ?? false),

    montypay_merchant_id: String(payload.montypay_merchant_id ?? "").trim(),
    montypay_api_key: String(payload.montypay_api_key ?? "").trim(),
    montypay_webhook_secret: String(payload.montypay_webhook_secret ?? "").trim(),
  };
}

export async function getPaymentSettings() {
  const res = await api.get("/payment-settings");

  return {
    ...res.data,
    settings: normalizeIncomingSettings(res?.data?.settings || res?.data || {}),
  };
}

export async function savePaymentSettings(payload) {
  const normalized = normalizeOutgoingPayload(payload);

  const res = await api.post("/payment-settings", normalized);

  return {
    ...res.data,
    settings: normalizeIncomingSettings(res?.data?.settings || res?.data || {}),
  };
}