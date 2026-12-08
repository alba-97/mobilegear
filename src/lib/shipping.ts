export const FREE_SHIPPING_THRESHOLD = 0;

export function freeShippingLabel(threshold = FREE_SHIPPING_THRESHOLD): string {
  return threshold > 0 ? `Free shipping over $${threshold.toFixed(2)}` : "Free standard shipping";
}

export type ShippingMethodId = "standard" | "express" | "pickup";

export interface ShippingMethod {
  id: ShippingMethodId;
  label: string;
  description: string;
  cost: number;
  eta: string;
}

export const SHIPPING_METHODS: ShippingMethod[] = [
  {
    id: "standard",
    label: "Standard",
    description: "Tracked parcel delivery",
    cost: 0,
    eta: "3–5 business days",
  },
  {
    id: "express",
    label: "Express",
    description: "Priority courier delivery",
    cost: 9.9,
    eta: "1–2 business days",
  },
  {
    id: "pickup",
    label: "Store pickup",
    description: "Pick up at Springfield HQ",
    cost: 0,
    eta: "Ready in 24 hours",
  },
];

export function shippingMethod(id: string | undefined): ShippingMethod {
  return SHIPPING_METHODS.find((method) => method.id === id) ?? SHIPPING_METHODS[0];
}

export function shippingCost(id: string | undefined): number {
  return shippingMethod(id).cost;
}
