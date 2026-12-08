import { NextRequest, NextResponse } from "next/server";
import { listProducts, parseProductQuery, createProduct } from "@/lib/products";
import { currentSession } from "@/lib/auth";
import { VariantError } from "@/lib/variants";

export async function GET(request: NextRequest) {
  const query = parseProductQuery(request.nextUrl.searchParams);
  return NextResponse.json(await listProducts(query));
}

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    description?: string;
    price?: number;
    category?: string;
    stock?: number;
    img?: string;
  } | null;
  if (
    !body?.name ||
    !body?.description ||
    body?.price === undefined ||
    !body?.category ||
    body?.stock === undefined ||
    !body?.img
  ) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }
  try {
    const created = await createProduct({
      name: body.name,
      description: body.description,
      price: Number(body.price),
      category: body.category,
      stock: Number(body.stock),
      img: body.img,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof VariantError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
