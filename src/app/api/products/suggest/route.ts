import { NextRequest, NextResponse } from "next/server";
import { suggestProducts } from "@/lib/products";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  return NextResponse.json({ suggestions: await suggestProducts(q) });
}
