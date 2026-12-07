import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getProduct } from "@/lib/products";
import { defaultVariant, restockVariant } from "@/lib/variants";
import { currentSession } from "@/lib/auth";

export const LOW_STOCK_THRESHOLD = 5;

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const threshold =
    Number(request.nextUrl.searchParams.get("threshold") ?? LOW_STOCK_THRESHOLD) ||
    LOW_STOCK_THRESHOLD;
  const db = getDb();
  const lowStock = db
    .prepare("SELECT * FROM products WHERE stock <= ? ORDER BY stock ASC, id ASC")
    .all(threshold) as unknown as Array<{
    id: number;
    name: string;
    description: string;
    price: number;
    category: string;
    stock: number;
    img: string;
    created_at: string;
    updated_at: string;
  }>;
  const totals = db
    .prepare("SELECT COUNT(*) AS products, COALESCE(SUM(stock), 0) AS units FROM products")
    .get() as unknown as {
    products: number;
    units: number;
  };
  const outOfStock = db
    .prepare("SELECT COUNT(*) AS count FROM products WHERE stock = 0")
    .get() as unknown as {
    count: number;
  };
  const value = db
    .prepare("SELECT COALESCE(SUM(price * stock), 0) AS value FROM products")
    .get() as unknown as {
    value: number;
  };
  return NextResponse.json({
    threshold,
    lowStock: lowStock.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      price: row.price,
      category: row.category,
      stock: row.stock,
      img: row.img,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    stats: {
      products: totals.products,
      units: totals.units,
      outOfStock: outOfStock.count,
      inventoryValue: Math.round(value.value * 100) / 100,
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    productId?: number;
    quantity?: number;
  } | null;
  const productId = Number(body?.productId);
  const quantity = Number(body?.quantity);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ message: "Invalid product" }, { status: 400 });
  }
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 10000) {
    return NextResponse.json({ message: "Quantity must be between 1 and 10000" }, { status: 400 });
  }
  const product = getProduct(productId);
  if (!product) return NextResponse.json({ message: "Product not found" }, { status: 404 });
  const variant = defaultVariant(productId);
  if (!variant) {
    return NextResponse.json({ message: "Product has no variants" }, { status: 400 });
  }
  restockVariant(variant.id, quantity);
  return NextResponse.json({ product: getProduct(productId), added: quantity });
}
