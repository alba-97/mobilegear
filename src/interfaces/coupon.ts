export type CouponKind = "percent" | "fixed" | "freeship";

export interface Coupon {
  id: number;
  code: string;
  kind: CouponKind;
  value: number;
  minTotal: number;
  startsAt: string;
  endsAt: string;
  maxUses: number;
  uses: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCoupon {
  code: string;
  kind: CouponKind;
  value: number;
  minTotal: number;
  endsAt: string;
}

export interface CouponInput {
  code: string;
  kind: CouponKind;
  value: number;
  minTotal: number;
  startsAt: string;
  endsAt: string;
  maxUses: number;
  active: boolean;
}

export interface DiscountQuote {
  code: string;
  kind: CouponKind;
  discount: number;
}

export interface AppliedCoupon {
  code: string;
  discount: number;
  kind: CouponKind;
}
