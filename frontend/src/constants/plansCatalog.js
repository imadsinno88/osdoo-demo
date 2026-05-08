/**
 * Shared frontend catalog for restaurant tiers.
 *
 * IMPORTANT:
 * - `id` values must match backend/database values exactly: free / pro / premium
 * - This file is the single source of truth for plan labels, pricing copy, and features.
 */
export const PLANS = [
  {
    id: "free",
    label: "Free",
    monthlyPrice: 0,
    shortDescription: "Launch a clean digital menu and start taking orders fast.",
    features: [
      "Branded digital menu and public ordering page",
      "Core dashboard access for daily restaurant management",
      "Simple setup for launching without monthly software cost",
    ],
    tone: "slate",
    badgeLabel: null,
    recommended: false,
  },
  {
    id: "pro",
    label: "Pro",
    monthlyPrice: 49,
    shortDescription: "Built for growing restaurants that need smoother operations.",
    features: [
      "Everything in Free, plus stronger workflow support",
      "Expanded dashboard tools for faster daily operations",
      "A more polished setup for higher-volume restaurant teams",
    ],
    tone: "cyan",
    badgeLabel: "Most popular",
    recommended: true,
  },
  {
    id: "premium",
    label: "Premium",
    monthlyPrice: 99,
    shortDescription: "Advanced platform experience for premium brands ready to scale.",
    features: [
      "Everything in Pro, with the fullest platform experience",
      "Growth-ready platform positioning for premium restaurant brands",
      "Best fit for teams that want maximum product polish and control",
    ],
    tone: "violet",
    badgeLabel: null,
    recommended: false,
  },
];

export function getPlanById(id) {
  const key = String(id || "").toLowerCase().trim();
  return PLANS.find((plan) => plan.id === key) ?? null;
}

export function getPlanIds() {
  return PLANS.map((plan) => plan.id);
}

