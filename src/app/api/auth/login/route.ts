import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation";
import { findUserByEmail } from "@/lib/users-orders";
import { verifyPassword } from "@/lib/passwords";
import { signSession, sessionCookieName } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password" }, { status: 400 });
  }
  const found = findUserByEmail(parsed.data.email);
  if (!found) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const ok = await verifyPassword(parsed.data.password, found.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const token = await signSession({ sub: found.id, email: found.email, role: found.role, firstName: found.firstName });
  const response = NextResponse.json({
    user: { id: found.id, email: found.email, firstName: found.firstName, lastName: found.lastName, role: found.role, createdAt: found.createdAt }
  });
  response.cookies.set(sessionCookieName, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 604800 });
  return response;
}
