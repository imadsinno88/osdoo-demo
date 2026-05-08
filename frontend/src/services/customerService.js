import api from "./api";

function normalizeCustomer(customer = {}) {
  const totalOrders = Number(
    customer.total_orders ?? customer.orders_count ?? 0
  );

  return {
    id: customer.id ?? null,
    name: customer.name ?? "",
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    notes: customer.notes ?? "",
    tags: Array.isArray(customer.tags) ? customer.tags : [],
    /** Canonical order count (API uses `total_orders`; some payloads use `orders_count`). */
    total_orders: totalOrders,
    /** Alias — same value as `total_orders` for legacy references. */
    orders_count: totalOrders,
    total_spent: Number(customer.total_spent ?? 0),
    currency: String(customer.currency || "").trim().toUpperCase() || null,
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
    currency: String(summary.currency || "").trim().toUpperCase() || null,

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
    currency: String(order.currency || "").trim().toUpperCase() || null,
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

export async function getCampaignCustomers(params = {}) {
  const res = await api.get("/campaigns/customers", { params });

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

function csvSafe(value) {
  if (value === null || value === undefined) {
    return "";
  }

  const normalized = Array.isArray(value)
    ? value.join(", ")
    : String(value);

  return `"${normalized.replace(/"/g, '""')}"`;
}

function buildCustomerCsv(customers = []) {
  const headers = [
    "id",
    "name",
    "phone",
    "email",
    "address",
    "total_orders",
    "total_spent",
    "currency",
    "last_order_at",
    "segment",
    "is_guest",
    "accepts_marketing",
    "whatsapp_opt_in",
    "created_at",
    "updated_at",
  ];

  const lines = [headers.map(csvSafe).join(",")];

  customers.forEach((customer = {}) => {
    lines.push(
      [
        customer.id ?? "",
        customer.name ?? "",
        customer.phone ?? "",
        customer.email ?? "",
        customer.address ?? "",
        Number(customer.total_orders ?? customer.orders_count ?? 0),
        Number(customer.total_spent ?? 0),
        customer.currency ?? "",
        customer.last_order_at ?? "",
        customer.segment ?? "",
        customer.is_guest ?? "",
        customer.accepts_marketing ?? "",
        customer.whatsapp_opt_in ?? "",
        customer.created_at ?? "",
        customer.updated_at ?? "",
      ]
        .map(csvSafe)
        .join(",")
    );
  });

  return `\uFEFF${lines.join("\r\n")}`;
}

function triggerCsvDownload(content, filename) {
  const blob = new Blob([content], {
    type: "text/csv;charset=utf-8;",
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
}

export async function exportCustomers(customers = []) {
  triggerCsvDownload(
    buildCustomerCsv(Array.isArray(customers) ? customers : []),
    "osdoo-customers-export.csv"
  );
}

export async function exportCampaignCustomers(customers = []) {
  triggerCsvDownload(
    buildCustomerCsv(Array.isArray(customers) ? customers : []),
    "osdoo-campaigns-export.csv"
  );
}

export async function exportCustomersCsv(params = {}) {
  return exportCustomers(params);
}
