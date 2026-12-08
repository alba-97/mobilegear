import { NextRequest, NextResponse } from "next/server";
import { listCoupons, createCoupon, type CouponInput } from "@/lib/coupons";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

async function requireAdmin() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return NextResponse.json({ coupons: await listCoupons() });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as CouponInput | null;
  if (!body) return NextResponse.json({ message: "Invalid coupon" }, { status: 400 });
  try {
    const created = await createCoupon(body);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
