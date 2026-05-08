import { formatCurrency } from "./currency";

export function normalizeOrdersResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.orders)) return data.orders;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.orders)) return data.data.orders;
  return [];
}

export function getStatusBadgeClass(status) {
  switch ((status || "").toLowerCase()) {
    case "completed":
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    case "confirmed":
      return "bg-cyan-50 text-cyan-700 border border-cyan-200";
    case "preparing":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    case "ready":
    case "out_for_delivery":
      return "bg-violet-50 text-violet-700 border border-violet-200";
    case "cancelled":
    case "canceled":
      return "bg-red-50 text-red-700 border border-red-200";
    case "pending":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    default:
      return "bg-slate-50 text-slate-700 border border-slate-200";
  }
}

export function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

export function formatDate(value) {
  if (!value) return "--";

  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export function formatTime(date) {
  if (!date) return "--";

  try {
    return new Intl.DateTimeFormat([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(date);
  } catch {
    return "--";
  }
}
