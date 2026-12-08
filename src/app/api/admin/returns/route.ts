import { NextRequest, NextResponse } from "next/server";
import { listReturns } from "@/lib/returns";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const status = request.nextUrl.searchParams.get("status") ?? undefined;
  return NextResponse.json({ returns: await listReturns(undefined, status || undefined) });
}
