import { formatCurrency, resolveCurrencyCode } from "./currency";

const DEFAULT_PHONE = "96176601523";

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatPrice(value, currency) {
  return formatCurrency(toNumber(value), currency);
}

function getItemName(item) {
  return item?.item_name || item?.name || item?.title || "Item";
}

function getItemQty(item) {
  return toNumber(item?.quantity || item?.qty || 1);
}

function getExactItemPrice(item) {
  const possiblePrice =
    item?.price ??
    item?.item_price ??
    item?.unit_price ??
    item?.pivot?.price ??
    item?.pivot?.item_price ??
    item?.pivot?.unit_price;

  if (
    possiblePrice !== undefined &&
    possiblePrice !== null &&
    possiblePrice !== "" &&
    Number(possiblePrice) > 0
  ) {
    return toNumber(possiblePrice);
  }

  return null;
}

export function buildWhatsAppMessage(order, items = [], options = {}) {
  const { mode = "full" } = options;
  const currency = resolveCurrencyCode(order?.currency);

  const lines = [];

  lines.push(`New Order #${order.order_number || order.id}`);
  lines.push("");
  lines.push(`Customer: ${order.customer_name || "Guest"}`);
  lines.push(`Phone: ${order.customer_phone || "-"}`);
  lines.push(`Delivery: ${order.delivery_type || "-"}`);
  lines.push(`Payment: ${order.payment_method || "-"}`);

  if (order.customer_address) {
    lines.push(`Address: ${order.customer_address}`);
  }

  if (order.notes) {
    lines.push(`Notes: ${order.notes}`);
  }

  if (mode === "full" && items.length > 0) {
    lines.push("");
    lines.push("Items:");

    items.forEach((item) => {
      const name = getItemName(item);
      const qty = getItemQty(item);
      const exactPrice = getExactItemPrice(item);

      if (exactPrice !== null) {
        lines.push(`- ${qty}x ${name} (${formatPrice(exactPrice, currency)})`);
      } else {
        lines.push(`- ${qty}x ${name}`);
      }
    });

    lines.push("");
    lines.push(`Subtotal: ${formatPrice(order.subtotal, currency)}`);
    lines.push(`Delivery Fee: ${formatPrice(order.delivery_fee, currency)}`);
  }

  lines.push("");
  lines.push(`Total: ${formatPrice(order.total, currency)}`);

  return lines.join("\n");
}

export function generateWhatsAppMessage(order, items = [], options = {}) {
  return encodeURIComponent(buildWhatsAppMessage(order, items, options));
}

export function openWhatsApp(order, items = [], options = {}) {
  const message = generateWhatsAppMessage(order, items, options);
  const phone = order.restaurant_phone || DEFAULT_PHONE;
  const url = `https://wa.me/${phone}?text=${message}`;
  window.open(url, "_blank");
}

export async function copyWhatsAppMessage(order, items = [], options = {}) {
  const text = buildWhatsAppMessage(order, items, options);
  await navigator.clipboard.writeText(text);
  return text;
}
