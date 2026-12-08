import { NextRequest, NextResponse } from "next/server";
import {
  inventorySnapshot,
  getProduct,
} from "@/lib/products";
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
  const snapshot = await inventorySnapshot(threshold);
  return NextResponse.json({ threshold, ...snapshot });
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
  const product = await getProduct(productId);
  if (!product) return NextResponse.json({ message: "Product not found" }, { status: 404 });
  const variant = await defaultVariant(productId);
  if (!variant) {
    return NextResponse.json({ message: "Product has no variants" }, { status: 400 });
  }
  await restockVariant(variant.id, quantity);
  return NextResponse.json({ product: await getProduct(productId), added: quantity });
}
