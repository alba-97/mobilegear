import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { getProduct } from "@/lib/products";
import { createVariant, listVariants, VariantError, type VariantInput } from "@/lib/variants";

interface Params {
  params: Promise<{ id: string }>;
}

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const { id: rawId } = await params;
  const productId = parseId(rawId);
  if (productId === null) {
    return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  }
  if (!(await getProduct(productId))) {
    return NextResponse.json(
      { message: `Product with id ${productId} not found` },
      { status: 404 },
    );
  }
  return NextResponse.json({ variants: await listVariants(productId) });
}

export async function POST(request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const { id: rawId } = await params;
  const productId = parseId(rawId);
  if (productId === null) {
    return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as VariantInput | null;
  if (!body) return NextResponse.json({ message: "Invalid body" }, { status: 400 });
  try {
    const created = await createVariant(productId, {
      name: body.name,
      sku: body.sku,
      price: body.price,
      stock: body.stock,
      img: body.img,
      active: body.active,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof VariantError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
