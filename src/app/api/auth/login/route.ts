import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { findUserByEmail, toUserJson } from "@/lib/users";
import { signSession, sessionCookieName } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;
  // Reject non-string credentials before they can reach a Mongo filter or bcrypt.
  if (
    (body?.email !== undefined && typeof body.email !== "string") ||
    (body?.password !== undefined && typeof body.password !== "string")
  ) {
    return NextResponse.json({ message: "Invalid credentials" }, { status: 400 });
  }
  const user = body?.email ? await findUserByEmail(body.email) : null;
  if (!user || !body?.password) {
    return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
  }
  const match = await bcrypt.compare(body.password, user.password);
  if (!match) {
    return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
  }
  const token = await signSession({ id: user._id, email: user.email, role: user.role });
  const response = NextResponse.json({ user: toUserJson(user) });
  response.cookies.set(sessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7200,
  });
  return response;
}
