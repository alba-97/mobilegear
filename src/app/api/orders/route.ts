import { NextRequest, NextResponse } from "next/server";
import { createOrder, listOrders, ShopError, type OrderQuery } from "@/lib/orders";
import { currentSession } from "@/lib/auth";
import { signOrderAccess } from "@/lib/orderAccess";

function parseOrderQuery(params: URLSearchParams, userId?: number): OrderQuery {
  const num = (key: string): number | undefined => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  return {
    userId,
    status: params.get("status") ?? undefined,
    minTotal: num("minTotal"),
    maxTotal: num("maxTotal"),
    startDate: params.get("startDate") ?? undefined,
    endDate: params.get("endDate") ?? undefined,
    page: num("page") ?? 1,
    limit: num("limit") ?? 10,
    sortBy: params.get("sortBy") ?? "createdAt",
    sortOrder: params.get("sortOrder") ?? "desc",
  };
}

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const query = parseOrderQuery(request.nextUrl.searchParams);
  return NextResponse.json(await listOrders(query));
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    items?: Array<{ productId: number; variantId?: number; quantity: number; price?: number }>;
    totalAmount?: number;
    paymentIntentId?: string;
    couponCode?: string;
    shippingMethod?: string;
    guestEmail?: string;
    shippingAddress?: {
      street: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
    };
  } | null;
  const session = await currentSession();
  const input = {
    items: body?.items ?? [],
    totalAmount: Number(body?.totalAmount ?? 0),
    paymentIntentId: body?.paymentIntentId ?? "",
    couponCode: body?.couponCode ?? "",
    shippingMethod: body?.shippingMethod ?? "standard",
    shippingAddress: body?.shippingAddress ?? {
      street: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
    },
  };
  try {
    if (session) {
      const order = await createOrder({ userId: session.id }, input);
      return NextResponse.json(order, { status: 201 });
    }
    const order = await createOrder({ userId: null, guestEmail: body?.guestEmail ?? "" }, input);
    return NextResponse.json(
      { ...order, accessToken: await signOrderAccess(order.id) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
