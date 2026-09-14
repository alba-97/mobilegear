import { NextRequest, NextResponse } from "next/server";
import { getOrderForUser } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const order = getOrderForUser(Number(id), session.id);
  if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });
  return NextResponse.json(order);
}
