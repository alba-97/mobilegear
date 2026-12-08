import { NextRequest, NextResponse } from "next/server";
import { decideReturn, type ReturnStatus } from "@/lib/returns";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { status?: string } | null;
  const status = body?.status as ReturnStatus;
  if (!["approved", "rejected", "refunded"].includes(status)) {
    return NextResponse.json({ message: "Invalid status" }, { status: 400 });
  }
  try {
    const updated = await decideReturn(Number(id), status);
    if (!updated) return NextResponse.json({ message: "Return not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
