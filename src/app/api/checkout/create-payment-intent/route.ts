import { NextRequest, NextResponse } from "next/server";
import { getProduct } from "@/lib/products";
import { paymentProvider } from "@/lib/payments";
import { currentSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    items?: Array<{ productId: number; quantity: number }>;
  } | null;
  const items = body?.items;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ message: "Invalid items array" }, { status: 400 });
  }
  let total = 0;
  const validated = [];
  for (const item of items) {
    const product = getProduct(item.productId);
    if (!product) {
      return NextResponse.json(
        { message: `Product with id ${item.productId} not found` },
        { status: 400 },
      );
    }
    if (!item.quantity || item.quantity <= 0) {
      return NextResponse.json(
        { message: `Invalid quantity for product ${item.productId}` },
        { status: 400 },
      );
    }
    if (product.stock < item.quantity) {
      return NextResponse.json(
        { message: `Insufficient stock for product ${item.productId}` },
        { status: 400 },
      );
    }
    validated.push({ ...item, price: product.price, subtotal: product.price * item.quantity });
    total += product.price * item.quantity;
  }
  const provider = paymentProvider();
  const intent = await provider.createIntent(total, {
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
  });
  return NextResponse.json({ clientSecret: intent.reference, items: validated, total });
}
