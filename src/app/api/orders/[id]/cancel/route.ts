import { NextRequest, NextResponse } from "next/server";
import { cancelOrderForUser, ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin");
  if (origin) {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(origin).host === new URL(request.url).host;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) {
      return NextResponse.json({ message: "Invalid origin" }, { status: 403 });
    }
  }

  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }

  try {
    const order = await cancelOrderForUser(orderId, session.id);
    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
