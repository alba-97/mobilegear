import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { listAllOrders, listOrdersForUser } from "@/lib/users-orders";
import { addressSchema } from "@/lib/validation";
import { paymentProvider } from "@/lib/payments";
import { cartTotals } from "@/lib/money";

const itemSchema = z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) });
const orderSchema = z.object({ items: z.array(itemSchema).min(1).max(50), address: addressSchema });

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const orders = user.role === "admin" ? listAllOrders() : listOrdersForUser(user.id);
  return NextResponse.json({ orders });
}

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  }
  const db = getDb();
  const lines: Array<{ productId: number; name: string; price: number; quantity: number }> = [];
  for (const item of parsed.data.items) {
    const row = db.prepare("SELECT id, name, price, stock FROM products WHERE id = ?").get(item.productId) as unknown as
      | { id: number; name: string; price: number; stock: number }
      | undefined;
    if (!row) return NextResponse.json({ error: `Product ${item.productId} not found` }, { status: 404 });
    if (row.stock < item.quantity) {
      return NextResponse.json({ error: `Only ${row.stock} left of ${row.name}` }, { status: 409 });
    }
    lines.push({ productId: row.id, name: row.name, price: row.price, quantity: item.quantity });
  }
  const totals = cartTotals(lines.map((line) => ({ productId: line.productId, name: line.name, price: line.price, img: "", quantity: line.quantity })));
  const provider = paymentProvider();
  const intent = await provider.createIntent(totals.total, parsed.data.address);
  const confirm = await provider.confirmIntent(intent.reference);
  if (!confirm.ok) return NextResponse.json({ error: "Payment failed" }, { status: 402 });
  const now = new Date().toISOString();
  const address = parsed.data.address;
  const insertOrder = db.prepare(
    "INSERT INTO orders (user_id, subtotal, shipping, tax, total, status, payment_ref, street, city, state, zip_code, country, created_at) VALUES (?, ?, ?, ?, ?, 'processing', ?, ?, ?, ?, ?, ?, ?)"
  );
  const orderId = Number(
    insertOrder.run(user.id, totals.subtotal, totals.shipping, totals.tax, totals.total, intent.reference, address.street, address.city, address.state, address.zipCode, address.country, now).lastInsertRowid
  );
  const insertItem = db.prepare("INSERT INTO order_items (order_id, product_id, product_name, quantity, price) VALUES (?, ?, ?, ?, ?)");
  const decrement = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
  db.exec("BEGIN;");
  try {
    for (const line of lines) {
      insertItem.run(orderId, line.productId, line.name, line.quantity, line.price);
      decrement.run(line.quantity, line.productId);
    }
    db.exec("COMMIT;");
  } catch {
    db.exec("ROLLBACK;");
    throw new Error("Order failed");
  }
  return NextResponse.json({ orderId, paymentRef: intent.reference, total: totals.total }, { status: 201 });
}
