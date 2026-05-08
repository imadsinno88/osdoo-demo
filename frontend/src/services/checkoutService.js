import api from "./api";

/**
 * H-03 — the public checkout endpoint is identified ONLY by the opaque
 * order_number (never by the guessable integer order_id), so we stop
 * sending `order_id` to /public/checkout/session from the browser.
 *
 * Dashboard-authenticated callers may still use the `/checkout/session`
 * route (not this helper) and pass `order_id` there.
 */
export async function createCheckoutSession(orderId, orderNumber = null) {
  if (!orderNumber) {
    throw new Error("order_number is required to start a public checkout session.");
  }

  const res = await api.post("/public/checkout/session", {
    order_number: orderNumber,
  });

  return res.data;
}
