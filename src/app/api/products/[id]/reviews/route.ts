import { NextRequest, NextResponse } from "next/server";
import { listReviews, addReview } from "@/lib/reviews";
import { reviewSchema } from "@/lib/validation";
import { currentUser } from "@/lib/auth";

interface Params {
  params: { id: string };
}

export async function GET(_request: NextRequest, { params }: Params) {
  return NextResponse.json({ reviews: listReviews(Number(params.id)) });
}

export async function POST(request: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review" }, { status: 400 });
  }
  const review = addReview(Number(params.id), {
    author: `${user.firstName} ${user.lastName.charAt(0)}.`,
    rating: parsed.data.rating,
    title: parsed.data.title,
    body: parsed.data.body
  });
  return NextResponse.json({ review }, { status: 201 });
}
