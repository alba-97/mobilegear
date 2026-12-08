import { NextResponse } from "next/server";
import { listCoupons } from "@/lib/coupons";
import { selectPublicCoupons } from "@/lib/deals";

export const dynamic = "force-dynamic";

export async function GET() {
  const coupons = selectPublicCoupons(await listCoupons(), new Date());
  return NextResponse.json({ coupons }, { headers: { "Cache-Control": "no-store" } });
}
