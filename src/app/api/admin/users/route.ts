import { NextRequest, NextResponse } from "next/server";
import { listUsersWithStats, updateUserRole } from "@/lib/users";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  const search = (request.nextUrl.searchParams.get("search") ?? "").trim();
  return NextResponse.json({ users: await listUsersWithStats(search) });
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
  const updated = await updateUserRole(userId, body.role);
  if (!updated) return NextResponse.json({ message: "User not found" }, { status: 404 });
  return NextResponse.json(updated);
}
