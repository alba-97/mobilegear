import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const minRating = Number(request.nextUrl.searchParams.get("minRating") ?? 0) || 0;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.*, p.name AS product_name, u.first_name || ' ' || u.last_name AS author
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       JOIN users u ON u.id = r.user_id
       WHERE r.rating >= ?
       ORDER BY r.id DESC LIMIT 100`,
    )
    .all(minRating) as unknown as Array<{
    id: number;
    product_id: number;
    user_id: number;
    product_name: string;
    author: string;
    rating: number;
    title: string;
    body: string;
    created_at: string;
    updated_at: string;
  }>;
  return NextResponse.json({
    reviews: rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      userId: row.user_id,
      productName: row.product_name,
      author: row.author,
      rating: row.rating,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  });
}
