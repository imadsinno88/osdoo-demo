import { resolveBusinessMode, BUSINESS_MODES } from "./businessMode";

/** Stories intro — one neutral line; avoids menu-only or restaurant-only phrasing. */
const STORIES_BLURB =
  "Short images for your storefront and discovery. Each runs 24 hours—add, replace, or remove anytime.";

/** Dashboard home hero + recent orders — mode-neutral. */
const DASHBOARD_HOME_COPY = {
  dashboardHomeIntro:
    "Monitor your business performance and follow order activity in real time.",
  dashboardRecentOrdersLine: "Latest activity from your recent orders.",
};

/**
 * Mode-neutral copy for the Campaigns workspace (search, refresh, export).
 * Shipped once — not per business_mode, to avoid over-long tables.
 */
/**
 * Customers page — summary `repeat_customers` from the API = 2+ total orders
 * (see `CustomerController` summary). The directory “Repeat” filter is 3+ orders
 * (`isRepeatCustomer`). This copy keeps that honest without changing any logic.
 */
export const customersSummaryStatCopy = {
  /** Stat card: matches server summary (2+). */
  returningTitle: "Returning customers",
  returningSubtitle: "2+ total orders in your base (summary). The Repeat filter is 3+ orders.",
  /** Segment button “Repeat” (list filter, not the stat). */
  segmentRepeatTooltip: "List filter: 3+ total orders (high frequency)",
};

export const campaignsWorkspaceCopy = {
  searchHelper:
    "Filters the list below. Refresh reloads the audience from the server using your current search text.",
  segmentHelper:
    "Segment buttons narrow the list below, together with search.",
  refreshButtonLabel: "Refresh audience",
  refreshButtonTitle:
    "Reload the audience from the server (applies the search text above on the request).",
  exportCsvButtonTitle:
    "Download a full customer CSV from the server (all records, not the filtered on-screen list).",
  copyPhonesButtonTitle:
    "Copy phone numbers for the visible audience (after segment and search).",
  exportToolsNote:
    "Export CSV is a full server download. Copy phone list uses your current on-screen audience only.",
};

/**
 * Mode-aware copy for owner dashboard (Analytics, Customers, Campaigns, Stories).
 * @param {object|string|null|undefined} source
 */
export function getOwnerDashboardCopy(source) {
  const m = resolveBusinessMode(
    source && typeof source === "object" && !Array.isArray(source)
      ? source
      : { business_mode: source }
  );

  if (m === BUSINESS_MODES.GROCERY) {
    return {
      ...DASHBOARD_HOME_COPY,
      nameFieldLabel: "Store name",
      analyticsHeaderLine:
        "Real dashboard analytics based on current store order data.",
      statusDistributionTitle: "Order status distribution",
      metricTotalTitle: "Total Orders",
      metricPendingTitle: "Pending orders",
      metricActiveTitle: "Active orders",
      metricCompletedTitle: "Completed orders",
      metricTotalSubtitle: "All orders recorded for this store",
      revenueSubtitle: "Total collected order value",
      completionRateSubtitle: "Completed orders divided by total orders",
      activeLoadSubtitle: (activeLoad) =>
        `${activeLoad}% of all orders currently active`,
      completedOrdersSubtitle: "Orders fully delivered or fulfilled",
      customersHero: "Real customer base built automatically from your store’s orders.",
      uniqueCustomersSubtitle: "Unique customers in this store",
      topCustomersLine: "Highest total spenders in this store.",
      emptyCustomerHint:
        "No customers found yet. Take orders through your store first to build your customer base.",
      filterNoMatchHint: "No customers matched the current filters.",
      storiesBlurb: STORIES_BLURB,
      businessNameFallback: "Your store",
    };
  }
  if (m === BUSINESS_MODES.STORE) {
    return {
      ...DASHBOARD_HOME_COPY,
      nameFieldLabel: "Store name",
      analyticsHeaderLine:
        "Real dashboard analytics based on current store sales data.",
      statusDistributionTitle: "Sales status distribution",
      metricTotalTitle: "Total Sales",
      metricPendingTitle: "Pending sales",
      metricActiveTitle: "Active sales",
      metricCompletedTitle: "Completed sales",
      metricTotalSubtitle: "All sales recorded for this store",
      revenueSubtitle: "Total collected sales value",
      completionRateSubtitle: "Completed sales divided by total sales",
      activeLoadSubtitle: (activeLoad) =>
        `${activeLoad}% of all sales currently active`,
      completedOrdersSubtitle: "Sales fully completed or fulfilled",
      customersHero: "Real customer base built automatically from your store’s sales.",
      uniqueCustomersSubtitle: "Unique customers in this store",
      topCustomersLine: "Highest total spenders in this store.",
      emptyCustomerHint:
        "No customers found yet. Take sales through your store first to build your customer base.",
      filterNoMatchHint: "No customers matched the current filters.",
      storiesBlurb: STORIES_BLURB,
      businessNameFallback: "Your store",
    };
  }
  if (m === BUSINESS_MODES.HYBRID) {
    return {
      ...DASHBOARD_HOME_COPY,
      nameFieldLabel: "Business name",
      analyticsHeaderLine:
        "Real dashboard analytics based on current business order data.",
      statusDistributionTitle: "Order status distribution",
      metricTotalTitle: "Total Orders",
      metricPendingTitle: "Pending orders",
      metricActiveTitle: "Active orders",
      metricCompletedTitle: "Completed orders",
      metricTotalSubtitle: "All orders recorded for this business",
      revenueSubtitle: "Total collected order value",
      completionRateSubtitle: "Completed orders divided by total orders",
      activeLoadSubtitle: (activeLoad) =>
        `${activeLoad}% of all orders currently active`,
      completedOrdersSubtitle: "Orders fully delivered or fulfilled",
      customersHero: "Real customer base built automatically from your business’s orders.",
      uniqueCustomersSubtitle: "Unique customers in this business",
      topCustomersLine: "Highest total spenders in this business.",
      emptyCustomerHint:
        "No customers found yet. Take orders through your business first to build your customer base.",
      filterNoMatchHint: "No customers matched the current filters.",
      storiesBlurb: STORIES_BLURB,
      businessNameFallback: "Your business",
    };
  }
  return {
    ...DASHBOARD_HOME_COPY,
    nameFieldLabel: "Restaurant name",
    analyticsHeaderLine:
      "Real dashboard analytics based on current restaurant order data.",
    statusDistributionTitle: "Order status distribution",
    metricTotalTitle: "Total Orders",
    metricPendingTitle: "Pending orders",
    metricActiveTitle: "Active orders",
    metricCompletedTitle: "Completed orders",
    metricTotalSubtitle: "All orders recorded for this restaurant",
    revenueSubtitle: "Total collected order value",
    completionRateSubtitle: "Completed orders divided by total orders",
    activeLoadSubtitle: (activeLoad) =>
      `${activeLoad}% of all orders currently active`,
    completedOrdersSubtitle: "Orders fully delivered or fulfilled",
    customersHero: "Real customer base built automatically from restaurant orders.",
    uniqueCustomersSubtitle: "Unique customers in this restaurant",
    topCustomersLine: "Highest total spenders in this restaurant.",
    emptyCustomerHint:
      "No customers found yet. Place public menu orders first to build your customer base.",
    filterNoMatchHint: "No customers matched the current filters.",
    storiesBlurb: STORIES_BLURB,
    businessNameFallback: "Your restaurant",
  };
}
