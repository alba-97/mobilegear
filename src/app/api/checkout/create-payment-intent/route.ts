import { NextRequest, NextResponse } from "next/server";
import { resolveCheckoutItems, ShopError, type CheckoutItemInput } from "@/lib/orders";
import { paymentProvider } from "@/lib/payments";
import { currentSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    items?: CheckoutItemInput[];
  } | null;
  try {
    const validated = resolveCheckoutItems(body?.items ?? []);
    const total = Math.round(validated.reduce((sum, item) => sum + item.subtotal, 0) * 100) / 100;
    const provider = paymentProvider();
    const intent = await provider.createIntent(total, {
      street: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
    });
    return NextResponse.json({ clientSecret: intent.reference, items: validated, total });
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
