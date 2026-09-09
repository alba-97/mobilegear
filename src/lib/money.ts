import type { CartLine } from "./types";

export const TAX_RATE = 0.08;
export const FREE_SHIPPING_THRESHOLD = 99;
export const FLAT_SHIPPING = 6.9;

export interface Totals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  count: number;
}

export function cartTotals(lines: CartLine[]): Totals {
  const raw = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const subtotal = Math.round(raw * 100) / 100;
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const shipping = subtotal <= 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING;
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + shipping + tax) * 100) / 100;
  return { subtotal, shipping, tax, total, count };
}

export function discountFor(role: string, subtotal: number): number {
  if (role === "admin") return subtotal * 0.1;
  if (subtotal >= 500) return subtotal * 0.05;
  return 0;
}

export function progressToFreeShipping(subtotal: number): number {
  if (subtotal >= FREE_SHIPPING_THRESHOLD) return 1;
  return subtotal / FREE_SHIPPING_THRESHOLD;
}
