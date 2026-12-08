import { NextResponse } from "next/server";
import { listOrders } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  return NextResponse.json(await listOrders({ userId: session.id }));
}
