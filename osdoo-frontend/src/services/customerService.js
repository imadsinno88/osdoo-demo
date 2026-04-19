import api from "./api";

function normalizeCustomer(customer = {}) {
  return {
    id: customer.id ?? null,
    name: customer.name ?? "",
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    notes: customer.notes ?? "",
    tags: Array.isArray(customer.tags) ? customer.tags : [],
    total_orders: Number(customer.total_orders ?? 0),
    total_spent: Number(customer.total_spent ?? 0),
    last_order_at: customer.last_order_at ?? null,
    is_guest: Boolean(customer.is_guest ?? true),
    segment: customer.segment ?? "standard",
    accepts_marketing: Boolean(customer.accepts_marketing ?? false),
    whatsapp_opt_in: Boolean(customer.whatsapp_opt_in ?? false),
    created_at: customer.created_at ?? null,
    updated_at: customer.updated_at ?? null,
  };
}

function normalizeSummary(summary = {}) {
  return {
    total_customers: Number(summary.total_customers ?? 0),
    vip_customers: Number(summary.vip_customers ?? 0),
    frequent_customers: Number(summary.frequent_customers ?? 0),
    new_customers: Number(summary.new_customers ?? 0),
    inactive_customers: Number(summary.inactive_customers ?? 0),
    total_revenue_from_customers: Number(
      summary.total_revenue_from_customers ?? 0
    ),

    // backward compatibility
    repeat_customers: Number(
      summary.repeat_customers ?? summary.frequent_customers ?? 0
    ),
    customers_with_phone: Number(summary.customers_with_phone ?? 0),
  };
}

function normalizeOrder(order = {}) {
  return {
    id: order.id ?? null,
    order_number: order.order_number ?? "",
    status: order.status ?? "pending",
    payment_status: order.payment_status ?? "pending",
    delivery_type: order.delivery_type ?? "",
    payment_method: order.payment_method ?? "",
    total: Number(order.total ?? 0),
    created_at: order.created_at ?? null,
  };
}

export async function getCustomers(params = {}) {
  const res = await api.get("/customers", { params });

  return {
    ...res.data,
    customers: Array.isArray(res?.data?.customers)
      ? res.data.customers.map(normalizeCustomer)
      : [],
    summary: normalizeSummary(res?.data?.summary || {}),
  };
}

export async function getCustomerDetails(customerId) {
  const res = await api.get(`/customers/${customerId}`);

  const recentOrders = Array.isArray(res?.data?.recent_orders)
    ? res.data.recent_orders.map(normalizeOrder)
    : [];

  const orders = Array.isArray(res?.data?.orders)
    ? res.data.orders.map(normalizeOrder)
    : recentOrders;

  return {
    ...res.data,
    customer: normalizeCustomer(res?.data?.customer || {}),
    recent_orders: recentOrders,
    orders,
  };
}

export async function updateCustomer(customerId, payload) {
  const res = await api.put(`/customers/${customerId}`, payload);

  return {
    ...res.data,
    customer: normalizeCustomer(res?.data?.customer || {}),
  };
}

export async function exportCustomers(params = {}) {
  const response = await api.get("/customers-export", {
    params,
    responseType: "blob",
  });

  return response.data;
}

export async function exportCustomersCsv(params = {}) {
  return exportCustomers(params);
}