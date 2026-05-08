/**
 * Customer segment rules — aligned with `CustomerController` (Laravel)
 * list filters and `resolveSegment()` thresholds.
 *
 * VIP:   total_spent >= 100
 * Repeat (frequent): total_orders >= 3
 * New:   total_orders <= 1
 */

export const CUSTOMER_VIP_MIN_SPENT = 100;
export const CUSTOMER_REPEAT_MIN_ORDERS = 3;

/** Canonical order count from a normalized customer (or raw API) object. */
export function orderCount(customer) {
  return Number(
    customer?.total_orders ?? customer?.orders_count ?? 0
  );
}

export function isVipCustomer(customer) {
  return Number(customer?.total_spent || 0) >= CUSTOMER_VIP_MIN_SPENT;
}

export function isRepeatCustomer(customer) {
  return orderCount(customer) >= CUSTOMER_REPEAT_MIN_ORDERS;
}

export function isNewCustomer(customer) {
  return orderCount(customer) <= 1;
}

/**
 * @param {string} segment — "", "vip", "repeat", "new", "with_phone"
 */
export function matchesSegmentFilter(segment, customer) {
  if (segment === "vip") return isVipCustomer(customer);
  if (segment === "repeat") return isRepeatCustomer(customer);
  if (segment === "new") return isNewCustomer(customer);
  if (segment === "with_phone") {
    return Boolean(String(customer?.phone || "").trim());
  }
  return true;
}

/** Profile card value line — order/spend tiers consistent with segment logic. */
export function customerValueSnapshotLabel(customer) {
  if (isVipCustomer(customer)) return "VIP customer";
  if (isRepeatCustomer(customer)) return "High-frequency customer";
  if (orderCount(customer) === 2) return "Returning customer";
  return "New / low-history customer";
}
