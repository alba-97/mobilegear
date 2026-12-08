import { NextRequest, NextResponse } from "next/server";
import { requestReturn } from "@/lib/returns";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as {
    items?: Array<{ productId: number; quantity: number }>;
    reason?: string;
  } | null;
  try {
    const created = await requestReturn(Number(id), session.id, {
      items: body?.items ?? [],
      reason: body?.reason ?? "",
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
