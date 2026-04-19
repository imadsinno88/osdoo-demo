import api from "./api";

/**
 * ================================
 * PUBLIC — SUBMIT PAYMENT PROOF
 * ================================
 */
export async function submitPaymentProof(orderNumber, formData) {
  if (!orderNumber) {
    throw new Error("Order number is required");
  }

  const res = await api.post(
    `/public/orders/${encodeURIComponent(orderNumber)}/payment-proof`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );

  return res.data;
}

/**
 * ================================
 * PUBLIC — GET CARD PAYMENT STATUS
 * ================================
 */
export async function getPaymentStatus(orderNumber) {
  if (!orderNumber) {
    throw new Error("Order number is required");
  }

  const res = await api.get("/checkout/return-status", {
    params: {
      order_number: orderNumber,
      order_id: orderNumber,
    },
  });

  return res.data;
}

/**
 * ================================
 * ADMIN — GET PAYMENTS LIST
 * ================================
 */
export async function getPayments(params = {}) {
  const res = await api.get("/payments", { params });
  return res.data;
}

/**
 * ================================
 * ADMIN — GET SINGLE PAYMENT DETAILS
 * ================================
 */
export async function getPaymentDetails(id) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const res = await api.get(`/payments/${id}`);
  return res.data;
}

/**
 * ================================
 * ADMIN — VERIFY PAYMENT
 * ================================
 */
export async function verifyPayment(id) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const res = await api.post(`/payments/${id}/verify`);
  return res.data;
}

/**
 * ================================
 * ADMIN — REJECT PAYMENT
 * ================================
 */
export async function rejectPayment(id, payload = {}) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const res = await api.post(`/payments/${id}/reject`, payload);
  return res.data;
}

/**
 * ================================
 * ADMIN — REFUND PAYMENT
 * ================================
 */
export async function refundPayment(id, amountOrPayload = {}) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const payload =
    typeof amountOrPayload === "string" || typeof amountOrPayload === "number"
      ? { amount: amountOrPayload }
      : amountOrPayload;

  const res = await api.post(`/payments/${id}/refund`, payload);
  return res.data;
}

/**
 * ================================
 * ADMIN — VOID PAYMENT
 * ================================
 */
export async function voidPayment(id) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const res = await api.post(`/payments/${id}/void`);
  return res.data;
}

/**
 * ================================
 * ADMIN — RETRY PAYMENT
 * ================================
 */
export async function retryPayment(id) {
  if (!id) {
    throw new Error("Payment id is required");
  }

  const res = await api.post(`/payments/${id}/retry`);
  return res.data;
}

/**
 * ================================
 * ADMIN — EXPORT PAYMENTS CSV
 * IMPORTANT: your backend route is /payments-export
 * ================================
 */
export async function exportPaymentsCsv(params = {}) {
  const res = await api.get("/payments-export", {
    params,
    responseType: "blob",
  });

  return res.data;
}
