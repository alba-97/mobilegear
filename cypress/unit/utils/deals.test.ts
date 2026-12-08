import { describe, it, expect } from "vitest";
import { selectPublicCoupons } from "@/lib/deals";
import type { Coupon } from "@/interfaces/coupon";

const base: Coupon = {
  id: 1,
  code: "WELCOME10",
  kind: "percent",
  value: 10,
  minTotal: 0,
  startsAt: "2026-01-01T00:00:00.000Z",
  endsAt: "2027-01-01T00:00:00.000Z",
  maxUses: 0,
  uses: 0,
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const coupon = (overrides: Partial<Coupon> = {}): Coupon => ({ ...base, ...overrides });
const now = new Date("2026-12-07T12:00:00.000Z");

describe("selectPublicCoupons", () => {
  it("includes active coupons inside their validity window", () => {
    const result = selectPublicCoupons([coupon()], now);

    expect(result).toEqual([
      {
        code: "WELCOME10",
        kind: "percent",
        value: 10,
        minTotal: 0,
        endsAt: "2027-01-01T00:00:00.000Z",
      },
    ]);
  });

  it("projects exactly the five public fields", () => {
    const [result] = selectPublicCoupons([coupon()], now);

    expect(Object.keys(result).sort()).toEqual(
      ["code", "endsAt", "kind", "minTotal", "value"].sort(),
    );
  });

  it("excludes inactive, future, expired, usage-capped and zero-value coupons", () => {
    const result = selectPublicCoupons(
      [
        coupon({ id: 1, code: "INACTIVE", active: false }),
        coupon({ id: 2, code: "FUTURE", startsAt: "2026-12-08T00:00:00.000Z" }),
        coupon({ id: 3, code: "EXPIRED", endsAt: "2026-12-06T23:59:59.999Z" }),
        coupon({ id: 4, code: "CAPPED", maxUses: 5, uses: 5 }),
        coupon({ id: 5, code: "ZERO", value: 0 }),
      ],
      now,
    );

    expect(result).toEqual([]);
  });

  it("allows a usage-capped coupon that still has uses left", () => {
    const result = selectPublicCoupons([coupon({ maxUses: 5, uses: 4 })], now);

    expect(result).toHaveLength(1);
  });

  it("treats invalid dates as not public", () => {
    const result = selectPublicCoupons(
      [
        coupon({ id: 1, code: "BADSTART", startsAt: "not-a-date" }),
        coupon({ id: 2, code: "BADEND", endsAt: "not-a-date" }),
      ],
      now,
    );

    expect(result).toEqual([]);
  });

  it("includes coupons whose window starts or ends exactly now", () => {
    const startsNow = selectPublicCoupons(
      [coupon({ code: "STARTS_NOW", startsAt: now.toISOString() })],
      now,
    );
    const endsNow = selectPublicCoupons(
      [coupon({ code: "ENDS_NOW", endsAt: now.toISOString() })],
      now,
    );

    expect(startsNow.map((entry) => entry.code)).toEqual(["STARTS_NOW"]);
    expect(endsNow.map((entry) => entry.code)).toEqual(["ENDS_NOW"]);
  });

  it("excludes coupons one millisecond outside the window", () => {
    const result = selectPublicCoupons(
      [
        coupon({ id: 1, code: "STARTS_LATE", startsAt: "2026-12-07T12:00:00.001Z" }),
        coupon({ id: 2, code: "ENDED", endsAt: "2026-12-07T11:59:59.999Z" }),
      ],
      now,
    );

    expect(result).toEqual([]);
  });

  it("sorts by expiry ascending and then by code ascending", () => {
    const result = selectPublicCoupons(
      [
        coupon({ id: 1, code: "LATE", endsAt: "2027-01-01T00:00:00.000Z" }),
        coupon({ id: 2, code: "SOON_B", endsAt: "2026-12-20T00:00:00.000Z" }),
        coupon({ id: 3, code: "SOON_A", endsAt: "2026-12-20T00:00:00.000Z" }),
      ],
      now,
    );

    expect(result.map((entry) => entry.code)).toEqual(["SOON_A", "SOON_B", "LATE"]);
  });
});
