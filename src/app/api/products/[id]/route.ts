import { NextRequest, NextResponse } from "next/server";
import { getProduct, updateProduct, deleteProduct, type ProductInput } from "@/lib/products";
import { currentSession } from "@/lib/auth";

interface Params {
  params: { id: string };
}

function invalidId(id: number): boolean {
  return !Number.isInteger(id) || id <= 0;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const id = parseInt(params.id, 10);
  if (invalidId(id)) return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  const product = getProduct(id);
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
  const updated = updateProduct(Number(params.id), body ?? {});
  if (!updated)
    return NextResponse.json(
      { message: `Product with id ${params.id} not found` },
      { status: 404 },
    );
  return NextResponse.json(updated);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const result = deleteProduct(Number(params.id));
  if (result === "missing")
    return NextResponse.json(
      { message: `Product with id ${params.id} not found` },
      { status: 404 },
    );
  if (result === "conflict") {
    return NextResponse.json(
      { message: "Cannot delete product because it has associated orders" },
      { status: 409 },
    );
  }
  return new NextResponse(null, { status: 204 });
}
