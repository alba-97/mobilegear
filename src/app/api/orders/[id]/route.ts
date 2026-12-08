import { NextRequest, NextResponse } from "next/server";
import { getOrderById } from "@/lib/orders";
import { currentSession } from "@/lib/auth";
import { readOrderAccess } from "@/lib/orderAccess";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }
  const order = await getOrderById(orderId);
  if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });

  const session = await currentSession();
  if (session && order.userId === session.id) {
    return NextResponse.json(order);
  }

  const token = request.nextUrl.searchParams.get("token");
  if (token) {
    const tokenOrderId = await readOrderAccess(token);
    if (tokenOrderId === order.id && order.userId === null) {
      return NextResponse.json(order);
    }
  }

  if (!session && !token) {
    return NextResponse.json({ message: "No token provided" }, { status: 401 });
  }
  return NextResponse.json({ message: "Order not found" }, { status: 404 });
}
