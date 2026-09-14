import { NextRequest, NextResponse } from "next/server";
import { quoteDiscount } from "@/lib/coupons";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    code?: string;
    subtotal?: number;
  } | null;
  if (!body?.code) return NextResponse.json({ message: "Code is required" }, { status: 400 });
  try {
    const quote = quoteDiscount(body.code, Number(body.subtotal ?? 0));
    return NextResponse.json(quote);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
