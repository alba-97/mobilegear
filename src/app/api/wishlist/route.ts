import { NextRequest, NextResponse } from "next/server";
import { listWishlist, addWishlistItem, wishlistIds } from "@/lib/wishlist";
import { currentSession } from "@/lib/auth";

export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  return NextResponse.json({
    items: await listWishlist(session.id),
    ids: await wishlistIds(session.id),
  });
}

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { productId?: number } | null;
  if (!body?.productId)
    return NextResponse.json({ message: "productId is required" }, { status: 400 });
  const ok = await addWishlistItem(session.id, Number(body.productId));
  if (!ok) return NextResponse.json({ message: "Product not found" }, { status: 404 });
  return NextResponse.json(
    { items: await listWishlist(session.id), ids: await wishlistIds(session.id) },
    { status: 201 },
  );
}
