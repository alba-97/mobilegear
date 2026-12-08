import { NextRequest, NextResponse } from "next/server";
import { removeWishlistItem } from "@/lib/wishlist";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ productId: string }>;
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { productId } = await params;
  const ok = await removeWishlistItem(session.id, Number(productId));
  if (!ok) return NextResponse.json({ message: "Wishlist item not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
