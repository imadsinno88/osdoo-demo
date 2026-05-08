function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function resolveVatConfig(source) {
  const enabled = Boolean(source?.enable_vat);
  const percentage = Math.max(0, Math.min(100, toNumber(source?.vat_percentage, 0)));
  const label = String(source?.vat_label || "VAT").trim() || "VAT";
  const included = Boolean(source?.vat_included_in_prices);

  return {
    enabled,
    percentage,
    label,
    included,
  };
}

export function computeVatPreview({
  subtotal = 0,
  deliveryFee = 0,
  discountAmount = 0,
  vatConfig,
}) {
  const subtotalNum = Math.max(0, toNumber(subtotal, 0));
  const deliveryNum = Math.max(0, toNumber(deliveryFee, 0));
  const discountNum = Math.max(0, toNumber(discountAmount, 0));
  const netItems = Math.max(0, subtotalNum - discountNum);
  const totalBeforeVat = netItems + deliveryNum;

  if (!vatConfig?.enabled || toNumber(vatConfig?.percentage, 0) <= 0) {
    return {
      vatAmount: 0,
      totalBeforeVat,
      total: totalBeforeVat,
    };
  }

  const rate = toNumber(vatConfig.percentage, 0) / 100;
  if (rate <= 0) {
    return {
      vatAmount: 0,
      totalBeforeVat,
      total: totalBeforeVat,
    };
  }

  if (vatConfig.included) {
    const vatAmount = netItems - netItems / (1 + rate);
    return {
      vatAmount,
      totalBeforeVat,
      total: totalBeforeVat,
    };
  }

  const vatAmount = netItems * rate;
  return {
    vatAmount,
    totalBeforeVat,
    total: totalBeforeVat + vatAmount,
  };
}

