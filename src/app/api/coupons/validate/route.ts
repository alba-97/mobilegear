import { NextRequest, NextResponse } from "next/server";
import { quoteDiscount } from "@/lib/coupons";
import { ShopError } from "@/lib/orders";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    code?: string;
    subtotal?: number;
  } | null;
  if (!body?.code) return NextResponse.json({ message: "Code is required" }, { status: 400 });
  try {
    const quote = await quoteDiscount(body.code, Number(body.subtotal ?? 0));
    return NextResponse.json(quote);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
