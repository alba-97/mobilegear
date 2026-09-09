import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation";
import { createUser, findUserByEmail } from "@/lib/users-orders";
import { hashPassword } from "@/lib/passwords";
import { signSession, sessionCookieName } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const existing = findUserByEmail(parsed.data.email);
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }
  const passwordHash = await hashPassword(parsed.data.password);
  const user = createUser({
    email: parsed.data.email,
    passwordHash,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    role: "user"
  });
  const token = await signSession({ sub: user.id, email: user.email, role: user.role, firstName: user.firstName });
  const response = NextResponse.json({ user }, { status: 201 });
  response.cookies.set(sessionCookieName, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 604800 });
  return response;
}
