import { NextRequest, NextResponse } from "next/server";
import { deleteAddress } from "@/lib/addresses";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const ok = await deleteAddress(session.id, Number(id));
  if (!ok) return NextResponse.json({ message: "Address not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
