import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addressSchema } from "@/lib/validation";
import { paymentProvider } from "@/lib/payments";

const schema = z.object({ amount: z.number().positive().max(100000), address: addressSchema });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid intent" }, { status: 400 });
  const provider = paymentProvider();
  const intent = await provider.createIntent(parsed.data.amount, parsed.data.address);
  return NextResponse.json({ intent });
}
