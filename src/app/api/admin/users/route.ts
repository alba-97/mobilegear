import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { UserJson } from "@/lib/users";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const search = (request.nextUrl.searchParams.get("search") ?? "").trim();
  const db = getDb();
  const rows = (search
    ? db
        .prepare(
          "SELECT id, email, first_name, last_name, role, created_at, updated_at FROM users WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ? ORDER BY id ASC",
        )
        .all(`%${search}%`, `%${search}%`, `%${search}%`)
    : db
        .prepare(
          "SELECT id, email, first_name, last_name, role, created_at, updated_at FROM users ORDER BY id ASC",
        )
        .all()) as unknown as Array<{
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    created_at: string;
    updated_at: string;
  }>;
  const users: Array<UserJson & { orders: number; spent: number }> = rows.map((row) => {
    const stats = db
      .prepare(
        "SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS spent FROM orders WHERE user_id = ? AND status != 'cancelled'",
      )
      .get(row.id) as unknown as { orders: number; spent: number };
    return {
      id: row.id,
      email: row.email,
      firstName: row.first_name,
      lastName: row.last_name,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      orders: stats.orders,
      spent: Math.round(stats.spent * 100) / 100,
    };
  });
  return NextResponse.json({ users });
}

export async function PATCH(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    userId?: number;
    role?: string;
  } | null;
  const userId = Number(body?.userId);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ message: "Invalid user" }, { status: 400 });
  }
  if (body?.role !== "admin" && body?.role !== "user") {
    return NextResponse.json({ message: "Invalid role" }, { status: 400 });
  }
  if (userId === session.id) {
    return NextResponse.json({ message: "You cannot change your own role" }, { status: 400 });
  }
  const db = getDb();
  const updated = db
    .prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?")
    .run(body.role, new Date().toISOString(), userId);
  if (Number(updated.changes) === 0) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }
  const row = db
    .prepare(
      "SELECT id, email, first_name, last_name, role, created_at, updated_at FROM users WHERE id = ?",
    )
    .get(userId) as unknown as
    | {
        id: number;
        email: string;
        first_name: string;
        last_name: string;
        role: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;
  if (!row) return NextResponse.json({ message: "User not found" }, { status: 404 });
  return NextResponse.json({
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}
