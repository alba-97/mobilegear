import type { ClientSession } from "mongodb";
import { getDb, isDuplicateKey } from "./db";
import { nextId, nextIdBlock } from "./ids";
import { ShopError } from "./orders";
import type { NotificationDoc } from "./notifications";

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

export interface CouponDoc {
  _id: number;
  code: string;
  kind: CouponKind;
  value: number;
  min_total: number;
  starts_at: string;
  ends_at: string;
  max_uses: number;
  uses: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

function toJson(row: CouponDoc): CouponJson {
  return {
    id: row._id,
    code: row.code,
    kind: row.kind,
    value: row.value,
    minTotal: row.min_total,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    maxUses: row.max_uses,
    uses: row.uses,
    active: row.active === true,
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
  if (typeof input.code !== "string" || !input.code || input.code.trim().length < 3)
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

export async function listCoupons(): Promise<CouponJson[]> {
  const db = await getDb();
  const rows = await db.collection<CouponDoc>("coupons").find().sort({ _id: -1 }).toArray();
  return rows.map(toJson);
}

export async function createCoupon(input: CouponInput): Promise<CouponJson> {
  validateInput(input);
  const db = await getDb();
  const code = input.code.trim().toUpperCase();
  const existing = await db.collection<CouponDoc>("coupons").findOne({ code });
  if (existing) throw new ShopError(409, "Coupon code already exists");
  const now = new Date().toISOString();
  const _id = await nextId("coupons");
  const doc: CouponDoc = {
    _id,
    code,
    kind: input.kind,
    value: input.value,
    min_total: input.minTotal || 0,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    max_uses: input.maxUses || 0,
    uses: 0,
    active: input.active === true,
    created_at: now,
    updated_at: now,
  };
  try {
    await db.collection<CouponDoc>("coupons").insertOne(doc);
  } catch (error) {
    if (isDuplicateKey(error)) throw new ShopError(409, "Coupon code already exists");
    throw error;
  }
  const coupon = toJson(doc);
  await broadcastCoupon(db, coupon, now);
  return coupon;
}

async function broadcastCoupon(
  db: Awaited<ReturnType<typeof getDb>>,
  coupon: CouponJson,
  now: string,
): Promise<void> {
  const users = await db
    .collection<{ _id: number }>("users")
    .find({}, { projection: { _id: 1 } })
    .toArray();
  if (users.length === 0) return;
  const first = await nextIdBlock("notifications", users.length);
  const body = describeCoupon(coupon);
  const docs: NotificationDoc[] = users.map((user, index) => ({
    _id: first + index,
    user_id: user._id,
    kind: "coupon_new",
    title: `New coupon: ${coupon.code}`,
    body,
    link: "/products",
    read_at: null,
    created_at: now,
  }));
  for (let index = 0; index < docs.length; index += 500) {
    await db
      .collection<NotificationDoc>("notifications")
      .insertMany(docs.slice(index, index + 500));
  }
}

export function describeCoupon(coupon: CouponJson): string {
  if (coupon.kind === "percent")
    return `${coupon.value}% off${coupon.minTotal > 0 ? ` on orders over $${coupon.minTotal.toFixed(2)}` : ""}.`;
  if (coupon.kind === "fixed")
    return `$${coupon.value.toFixed(2)} off${coupon.minTotal > 0 ? ` on orders over $${coupon.minTotal.toFixed(2)}` : ""}.`;
  return "Free shipping on your order.";
}

export async function updateCoupon(
  id: number,
  input: Partial<CouponInput>,
): Promise<CouponJson | null> {
  const db = await getDb();
  const row = await db.collection<CouponDoc>("coupons").findOne({ _id: id });
  if (!row) return null;
  const next: CouponInput = {
    code: input.code ?? row.code,
    kind: input.kind ?? row.kind,
    value: input.value ?? row.value,
    minTotal: input.minTotal ?? row.min_total,
    startsAt: input.startsAt ?? row.starts_at,
    endsAt: input.endsAt ?? row.ends_at,
    maxUses: input.maxUses ?? row.max_uses,
    active: input.active ?? row.active === true,
  };
  validateInput(next);
  const code = next.code.trim().toUpperCase();
  const clash = await db
    .collection<CouponDoc>("coupons")
    .findOne({ code, _id: { $ne: id } });
  if (clash) throw new ShopError(409, "Coupon code already exists");
  try {
    await db.collection<CouponDoc>("coupons").updateOne(
      { _id: id },
      {
        $set: {
          code,
          kind: next.kind,
          value: next.value,
          min_total: next.minTotal,
          starts_at: next.startsAt,
          ends_at: next.endsAt,
          max_uses: next.maxUses,
          active: next.active,
          updated_at: new Date().toISOString(),
        },
      },
    );
  } catch (error) {
    if (isDuplicateKey(error)) throw new ShopError(409, "Coupon code already exists");
    throw error;
  }
  const updated = await db.collection<CouponDoc>("coupons").findOne({ _id: id });
  return updated ? toJson(updated) : null;
}

export async function deleteCoupon(id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db.collection<CouponDoc>("coupons").deleteOne({ _id: id });
  return result.deletedCount > 0;
}

export interface DiscountQuote {
  code: string;
  kind: CouponKind;
  discount: number;
}

export async function quoteDiscount(
  code: string,
  subtotal: number,
  now = new Date(),
): Promise<DiscountQuote> {
  // A JSON object must not reach `code.trim()` or the filter below.
  if (typeof code !== "string") throw new ShopError(400, "Invalid coupon code");
  const db = await getDb();
  const row = await db
    .collection<CouponDoc>("coupons")
    .findOne({ code: code.trim().toUpperCase() });
  if (!row || row.active !== true) throw new ShopError(400, "Invalid coupon code");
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

export async function consumeCoupon(code: string, session?: ClientSession): Promise<void> {
  if (typeof code !== "string") throw new ShopError(400, "Invalid coupon code");
  const db = await getDb();
  await db
    .collection<CouponDoc>("coupons")
    .updateOne({ code: code.trim().toUpperCase() }, { $inc: { uses: 1 } }, { session });
}
