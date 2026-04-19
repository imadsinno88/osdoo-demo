/**
 * Frontend catalog for restaurant billing tiers.
 * Plan `id` values must match API / backend: free, pro, premium.
 */

export const PLANS = [
  {
    id: "free",
    label: "Free",
    monthlyPrice: 0,
    features: [
      "Core menu and public ordering",
      "Essential dashboard access",
    ],
    tone: "slate",
  },
  {
    id: "pro",
    label: "Pro",
    monthlyPrice: 49,
    features: [
      "Everything in Free",
      "Expanded operations and priority workflows",
    ],
    tone: "cyan",
    recommended: true,
  },
  {
    id: "premium",
    label: "Premium",
    monthlyPrice: 99,
    features: [
      "Everything in Pro",
      "Full platform polish and growth-ready tooling",
    ],
    tone: "violet",
  },
];

export function getPlanById(id) {
  const key = String(id || "").toLowerCase().trim();
  return PLANS.find((plan) => plan.id === key) ?? null;
}

export function getPlanIds() {
  return PLANS.map((plan) => plan.id);
}
