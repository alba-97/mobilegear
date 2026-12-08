import { NextRequest, NextResponse } from "next/server";
import { deleteReview } from "@/lib/reviews";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const ok = await deleteReview(Number(id), session.id, session.role === "admin");
  if (!ok) return NextResponse.json({ message: "Review not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
