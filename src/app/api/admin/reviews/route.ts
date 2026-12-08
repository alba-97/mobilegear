import { NextRequest, NextResponse } from "next/server";
import { listReviewsForAdmin } from "@/lib/reviews";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const minRating = Number(request.nextUrl.searchParams.get("minRating") ?? 0) || 0;
  return NextResponse.json({ reviews: await listReviewsForAdmin(minRating) });
}
