function clean(value) {
  const text = String(value ?? "").trim();
  return text || "";
}

// Contract reference: docs/ADDRESS-DATA-CONTRACT.md (sections 6, 7, 8).
// Keep all order address displays aligned by using these shared formatters.
export function formatOrderDeliveryAddress(order) {
  const parts = [
    clean(order?.delivery_city),
    clean(order?.delivery_address_line) || clean(order?.customer_address),
    clean(order?.delivery_building),
    clean(order?.delivery_floor),
  ].filter(Boolean);

  if (parts.length > 0) {
    return parts.join(", ");
  }

  return clean(order?.customer_address);
}

export function formatOrderReceiverSummary(order) {
  const name = clean(order?.customer_name);
  const phone = clean(order?.customer_phone);
  if (name && phone) return `${name} • ${phone}`;
  return name || phone;
}

export function formatOrderDeliveryNote(order) {
  return clean(order?.delivery_note) || clean(order?.notes);
}
