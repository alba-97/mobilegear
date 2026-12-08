import type { Coupon, PublicCoupon } from "../interfaces/coupon";

function parsedTime(value: string): number | null {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Project the coupons that are safe to show on the public storefront.
 * A coupon qualifies only while it is active, inside its validity window,
 * not usage-capped and carries a positive value.
 */
export function selectPublicCoupons(coupons: Coupon[], now: Date): PublicCoupon[] {
  const nowTime = now.getTime();

  return coupons
    .filter((coupon) => {
      if (coupon.active !== true) return false;
      const startsAt = parsedTime(coupon.startsAt);
      const endsAt = parsedTime(coupon.endsAt);
      if (startsAt === null || endsAt === null) return false;
      if (startsAt > nowTime) return false;
      if (nowTime > endsAt) return false;
      if (coupon.maxUses !== 0 && coupon.uses >= coupon.maxUses) return false;
      if (!(coupon.value > 0)) return false;
      return true;
    })
    .map((coupon) => ({
      code: coupon.code,
      kind: coupon.kind,
      value: coupon.value,
      minTotal: coupon.minTotal,
      endsAt: coupon.endsAt,
    }))
    .sort((a, b) => {
      const aEnds = parsedTime(a.endsAt) ?? 0;
      const bEnds = parsedTime(b.endsAt) ?? 0;
      if (aEnds !== bEnds) return aEnds - bEnds;
      if (a.code !== b.code) return a.code < b.code ? -1 : 1;
      return 0;
    });
}
