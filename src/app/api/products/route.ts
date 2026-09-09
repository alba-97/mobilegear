import { NextRequest, NextResponse } from "next/server";
import { listProducts, createProduct } from "@/lib/products";
import { productSchema } from "@/lib/validation";
import { currentUser } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({ products: listProducts() });
}

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid product" }, { status: 400 });
  }
  const created = createProduct(parsed.data);
  return NextResponse.json({ product: created }, { status: 201 });
}
