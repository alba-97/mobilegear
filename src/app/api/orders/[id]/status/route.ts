import { NextRequest, NextResponse } from "next/server";
import { updateOrderStatus, ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    status?: string;
    note?: string;
  } | null;
  const { id } = await params;
  try {
    const order = await updateOrderStatus(Number(id), body?.status ?? "", body?.note ?? "");
    if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
