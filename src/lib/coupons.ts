import { getDb } from "./db";
import { ShopError } from "./orders";
import { notify } from "./notifications";

export type CouponKind = "percent" | "fixed" | "freeship";

export interface CouponJson {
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

interface CouponRow {
  id: number;
  code: string;
  kind: CouponKind;
  value: number;
  min_total: number;
  starts_at: string;
  ends_at: string;
  max_uses: number;
  uses: number;
  active: number;
  created_at: string;
  updated_at: string;
}

function toJson(row: CouponRow): CouponJson {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    value: row.value,
    minTotal: row.min_total,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    maxUses: row.max_uses,
    uses: row.uses,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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

function validateInput(input: CouponInput): void {
  if (!input.code || input.code.trim().length < 3)
    throw new ShopError(400, "Code must be at least 3 characters");
  if (!["percent", "fixed", "freeship"].includes(input.kind))
    throw new ShopError(400, "Invalid coupon kind");
  if (!(input.value > 0)) throw new ShopError(400, "Value must be positive");
  if (input.kind === "percent" && input.value > 90)
    throw new ShopError(400, "Percent discount cannot exceed 90");
  if (new Date(input.startsAt).toString() === "Invalid Date")
    throw new ShopError(400, "Invalid start date");
  if (new Date(input.endsAt).toString() === "Invalid Date")
    throw new ShopError(400, "Invalid end date");
  if (new Date(input.endsAt) <= new Date(input.startsAt)) {
    throw new ShopError(400, "End date must be after start date");
  }
}

export function listCoupons(): CouponJson[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM coupons ORDER BY id DESC").all() as unknown as CouponRow[];
  return rows.map(toJson);
}

export function createCoupon(input: CouponInput): CouponJson {
  validateInput(input);
  const db = getDb();
  const code = input.code.trim().toUpperCase();
  const existing = db.prepare("SELECT id FROM coupons WHERE code = ?").get(code);
  if (existing) throw new ShopError(409, "Coupon code already exists");
  const now = new Date().toISOString();
  const id = Number(
    db
      .prepare(
        "INSERT INTO coupons (code, kind, value, min_total, starts_at, ends_at, max_uses, uses, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)",
      )
      .run(
        code,
        input.kind,
        input.value,
        input.minTotal || 0,
        input.startsAt,
        input.endsAt,
        input.maxUses || 0,
        input.active ? 1 : 0,
        now,
        now,
      ).lastInsertRowid,
  );
  const created = db.prepare("SELECT * FROM coupons WHERE id = ?").get(id) as unknown as CouponRow;
  const coupon = toJson(created);
  const users = db.prepare("SELECT id FROM users").all() as unknown as Array<{ id: number }>;
  for (const user of users) {
    notify(
      user.id,
      "coupon_new",
      `New coupon: ${coupon.code}`,
      describeCoupon(coupon),
      "/products",
      now,
    );
  }
  return coupon;
}

export function describeCoupon(coupon: CouponJson): string {
  if (coupon.kind === "percent")
    return `${coupon.value}% off${coupon.minTotal > 0 ? ` on orders over $${coupon.minTotal.toFixed(2)}` : ""}.`;
  if (coupon.kind === "fixed")
    return `$${coupon.value.toFixed(2)} off${coupon.minTotal > 0 ? ` on orders over $${coupon.minTotal.toFixed(2)}` : ""}.`;
  return "Free shipping on your order.";
}

export function updateCoupon(id: number, input: Partial<CouponInput>): CouponJson | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM coupons WHERE id = ?").get(id) as unknown as
    CouponRow | undefined;
  if (!row) return null;
  const next: CouponInput = {
    code: input.code ?? row.code,
    kind: input.kind ?? row.kind,
    value: input.value ?? row.value,
    minTotal: input.minTotal ?? row.min_total,
    startsAt: input.startsAt ?? row.starts_at,
    endsAt: input.endsAt ?? row.ends_at,
    maxUses: input.maxUses ?? row.max_uses,
    active: input.active ?? row.active === 1,
  };
  validateInput(next);
  const code = next.code.trim().toUpperCase();
  const clash = db.prepare("SELECT id FROM coupons WHERE code = ? AND id != ?").get(code, id);
  if (clash) throw new ShopError(409, "Coupon code already exists");
  db.prepare(
    "UPDATE coupons SET code = ?, kind = ?, value = ?, min_total = ?, starts_at = ?, ends_at = ?, max_uses = ?, active = ?, updated_at = ? WHERE id = ?",
  ).run(
    code,
    next.kind,
    next.value,
    next.minTotal,
    next.startsAt,
    next.endsAt,
    next.maxUses,
    next.active ? 1 : 0,
    new Date().toISOString(),
    id,
  );
  const updated = db.prepare("SELECT * FROM coupons WHERE id = ?").get(id) as unknown as CouponRow;
  return toJson(updated);
}

export function deleteCoupon(id: number): boolean {
  const result = getDb().prepare("DELETE FROM coupons WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

export interface DiscountQuote {
  code: string;
  kind: CouponKind;
  discount: number;
}

export function quoteDiscount(code: string, subtotal: number, now = new Date()): DiscountQuote {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM coupons WHERE code = ?")
    .get(code.trim().toUpperCase()) as unknown as CouponRow | undefined;
  if (!row || row.active !== 1) throw new ShopError(400, "Invalid coupon code");
  if (new Date(row.starts_at) > now) throw new ShopError(400, "Coupon is not active yet");
  if (new Date(row.ends_at) < now) throw new ShopError(400, "Coupon has expired");
  if (row.max_uses > 0 && row.uses >= row.max_uses)
    throw new ShopError(400, "Coupon usage limit reached");
  if (subtotal < row.min_total)
    throw new ShopError(400, `Coupon requires a minimum of $${row.min_total.toFixed(2)}`);
  let discount = 0;
  if (row.kind === "percent") discount = Math.round(subtotal * (row.value / 100) * 100) / 100;
  else if (row.kind === "fixed") discount = Math.min(row.value, subtotal);
  else discount = 0;
  return { code: row.code, kind: row.kind, discount };
}

export function consumeCoupon(code: string): void {
  getDb()
    .prepare("UPDATE coupons SET uses = uses + 1 WHERE code = ?")
    .run(code.trim().toUpperCase());
}
