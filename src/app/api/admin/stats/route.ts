import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { dashboardStats, listAllOrders } from "@/lib/users-orders";

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }
  return NextResponse.json({ stats: dashboardStats(), recent: listAllOrders().slice(0, 6) });
}
