import { NextRequest, NextResponse } from "next/server";
import { updateCoupon, deleteCoupon, type CouponInput } from "@/lib/coupons";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

async function requireAdmin() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  return null;
}

export async function PUT(request: NextRequest, { params }: Params) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Partial<CouponInput> | null;
  try {
    const updated = await updateCoupon(Number(id), body ?? {});
    if (!updated) return NextResponse.json({ message: "Coupon not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const ok = await deleteCoupon(Number(id));
  if (!ok) return NextResponse.json({ message: "Coupon not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
