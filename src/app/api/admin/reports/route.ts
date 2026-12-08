import { NextRequest, NextResponse } from "next/server";
import { salesReport } from "@/lib/reports";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const days = Number(request.nextUrl.searchParams.get("days") ?? 30) || 30;
  return NextResponse.json(await salesReport(days));
}
