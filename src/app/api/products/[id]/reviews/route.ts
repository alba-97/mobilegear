import { NextRequest, NextResponse } from "next/server";
import { listReviews, createReview } from "@/lib/reviews";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const productId = parseInt(id, 10);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  }
  return NextResponse.json(await listReviews(productId));
}

export async function POST(request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as {
    rating?: number;
    title?: string;
    body?: string;
  } | null;
  try {
    const review = await createReview(Number(id), session.id, {
      rating: Number(body?.rating),
      title: body?.title ?? "",
      body: body?.body ?? "",
    });
    return NextResponse.json(review, { status: 201 });
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
