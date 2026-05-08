/**
 * Currency System — Phase C2 (Display Layer).
 *
 * Pure, stateless formatters for currency display. Intentionally contains:
 *   - NO network calls
 *   - NO backend coupling
 *   - NO mutation of order / item / payment state
 *
 * Used by the POS, public menu, checkout, and receipt surfaces as a read-only
 * presentation helper.
 */

const DEFAULT_CURRENCY = "USD";

const CURRENCY_FRACTION_DIGITS = {
  LBP: 0,
};

export function normalizeCurrencyCode(code) {
  const value = String(code || "").toUpperCase().trim();
  return value || "";
}

export function resolveCurrencyCode(...codes) {
  for (const code of codes) {
    const normalized = String(code || "").toUpperCase().trim();
    if (normalized) {
      return normalized;
    }
  }

  return "";
}

/**
 * Format a numeric amount using the provided currency's display rules.
 * Always returns a string; never throws, never mutates the input.
 *
 * Examples:
 *   formatMoney(12, "USD") -> "$12.00"
 *   formatMoney(1200000, "LBP") -> "LBP 1,200,000"
 */
export function formatCurrency(amount, currency = "") {
  const numeric = Number(amount);
  const normalizedNumeric =
    Number.isFinite(numeric) && Math.abs(numeric) < 0.005 ? 0 : numeric;
  const safeAmount = Number.isFinite(normalizedNumeric) ? normalizedNumeric : 0;
  const code = resolveCurrencyCode(currency);
  const digits = code ? CURRENCY_FRACTION_DIGITS[code] ?? 2 : 2;

  if (!code) {
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(safeAmount);
  }

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(safeAmount);
  } catch {
    return `${code} ${safeAmount.toFixed(digits)}`;
  }
}

export function formatMoney(amount, currency = "") {
  return formatCurrency(amount, currency);
}

/**
 * Simple multiplication-based conversion. Returns the input amount
 * untouched if the rate is missing or non-positive — safer than
 * returning NaN because callers display the result directly.
 */
export function convertCurrency(amount, rate) {
  const numericAmount = Number(amount);
  const numericRate = Number(rate);

  if (!Number.isFinite(numericAmount)) return 0;
  if (!Number.isFinite(numericRate) || numericRate <= 0) return numericAmount;

  return numericAmount * numericRate;
}

/**
 * Resolve a settings-like object (from the dashboard /api/settings or
 * the public menu restaurant block) into the secondary display string,
 * or null when the secondary currency should be hidden.
 *
 * Returns `null` when:
 *   - `settings` is missing
 *   - `show_secondary_currency` is false / unset
 *   - `exchange_rate` is missing or <= 0
 *   - base and secondary currency codes are the same
 *
 * Otherwise returns a string shaped like "≈ LBP 447,500".
 */
export function getSecondaryDisplay(amount, settings) {
  if (!settings) return null;
  if (!settings.show_secondary_currency) return null;

  const rate = Number(settings.exchange_rate);
  if (!Number.isFinite(rate) || rate <= 0) return null;

  const baseCurrency = normalizeCurrencyCode(
    settings.base_currency || settings.currency || DEFAULT_CURRENCY
  );
  const secondaryCurrency = normalizeCurrencyCode(
    settings.secondary_currency || "LBP"
  );

  if (secondaryCurrency === baseCurrency) return null;

  const converted = convertCurrency(amount, rate);
  return `≈ ${formatCurrency(converted, secondaryCurrency)}`;
}

/**
 * Returns the currency code treated as "primary" for display.
 * Returns empty string when unknown to avoid silently implying USD.
 */
export function getPrimaryCurrencyCode(settings) {
  return normalizeCurrencyCode(settings?.base_currency || settings?.currency);
}

/**
 * Prefix for primary-currency amounts (e.g. "$" or "LBP ") — for input affordances.
 */
export function getPrimaryAmountPrefix(settings) {
  const code = resolveCurrencyCode(settings?.base_currency, settings?.currency);

  if (!code) {
    return "";
  }

  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).formatToParts(0);
    const currencyPart = parts.find((part) => part.type === "currency")?.value;
    if (currencyPart) {
      return `${currencyPart} `;
    }
  } catch {
    // ignore and use text fallback
  }

  return `${code} `;
}

/**
 * Returns a short exchange-rate summary line such as "1 USD = 89,500 LBP".
 * Returns `null` whenever `getSecondaryDisplay` would return null, so
 * consumers can render both together without duplicating checks.
 */
export function getExchangeRateLabel(settings) {
  if (!settings) return null;
  if (!settings.show_secondary_currency) return null;

  const rate = Number(settings.exchange_rate);
  if (!Number.isFinite(rate) || rate <= 0) return null;

  const baseCurrency = normalizeCurrencyCode(
    settings.base_currency || settings.currency || DEFAULT_CURRENCY
  );
  const secondaryCurrency = normalizeCurrencyCode(
    settings.secondary_currency || "LBP"
  );

  if (secondaryCurrency === baseCurrency) return null;

  const digits = CURRENCY_FRACTION_DIGITS[secondaryCurrency] ?? 2;
  const rateDisplay = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(rate);

  return `1 ${baseCurrency} = ${rateDisplay} ${secondaryCurrency}`;
}
