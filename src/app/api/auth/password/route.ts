import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { findUserByEmail } from "@/lib/users";
import { getDb } from "@/lib/db";
import { currentSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
  } | null;
  if (!body?.currentPassword || !body?.newPassword) {
    return NextResponse.json({ message: "Both passwords are required" }, { status: 400 });
  }
  if (body.newPassword.length < 6) {
    return NextResponse.json(
      { message: "New password must be at least 6 characters" },
      { status: 400 },
    );
  }
  const row = findUserByEmail(session.email);
  if (!row) return NextResponse.json({ message: "User not found" }, { status: 404 });
  const match = await bcrypt.compare(body.currentPassword, row.password);
  if (!match)
    return NextResponse.json({ message: "Current password is incorrect" }, { status: 401 });
  const hashed = await bcrypt.hash(body.newPassword, 10);
  getDb()
    .prepare("UPDATE users SET password = ?, updated_at = ? WHERE id = ?")
    .run(hashed, new Date().toISOString(), session.id);
  return NextResponse.json({ ok: true });
}
