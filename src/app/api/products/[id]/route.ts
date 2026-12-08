import { NextRequest, NextResponse } from "next/server";
import { getProduct, updateProduct, deleteProduct, type ProductInput } from "@/lib/products";
import { currentSession } from "@/lib/auth";
import { VariantError } from "@/lib/variants";

interface Params {
  params: Promise<{ id: string }>;
}

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (id === null) return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  const product = await getProduct(id);
  if (!product)
    return NextResponse.json({ message: `Product with id ${id} not found` }, { status: 404 });
  return NextResponse.json(product);
}

export async function PUT(request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as Partial<ProductInput> | null;
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (id === null) return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  try {
    const updated = await updateProduct(id, body ?? {});
    if (!updated)
      return NextResponse.json({ message: `Product with id ${rawId} not found` }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof VariantError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (id === null) return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  const result = await deleteProduct(id);
  if (result === "missing")
    return NextResponse.json({ message: `Product with id ${rawId} not found` }, { status: 404 });
  if (result === "conflict") {
    return NextResponse.json(
      { message: "Cannot delete product because it has associated orders" },
      { status: 409 },
    );
  }
  return new NextResponse(null, { status: 204 });
}
