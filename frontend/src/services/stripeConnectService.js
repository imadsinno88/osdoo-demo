import api from "./api";

function normalizeStatus(payload) {
  const stripe = payload?.stripe || payload || {};

  return {
    connected: Boolean(stripe.connected || stripe.stripe_account_id),
    stripe_account_id: stripe.stripe_account_id || "",
    charges_enabled: Boolean(stripe.charges_enabled),
    details_submitted: Boolean(stripe.details_submitted),
    message: payload?.message || "",
    refreshed_at: payload?.refreshed_at || stripe.refreshed_at || "",
  };
}

export async function connectStripeAccount() {
  const response = await api.post("/restaurant/stripe/connect");
  return normalizeStatus(response.data);
}

export async function getStripeOnboardingLink() {
  const response = await api.get("/restaurant/stripe/onboarding-link");
  return response.data?.url || "";
}

export async function getStripeConnectStatus() {
  const response = await api.get("/restaurant/stripe/status");
  return normalizeStatus(response.data);
}
