import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createUser, findUserByEmail } from "@/lib/users";
import { signSession, sessionCookieName } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    firstName?: string;
    lastName?: string;
  } | null;
  if (!body?.email || !body?.password || !body?.firstName || !body?.lastName) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }
  const existing = await findUserByEmail(body.email);
  if (existing) {
    return NextResponse.json(
      { message: "An account with this email already exists." },
      { status: 400 },
    );
  }
  const hashed = await bcrypt.hash(body.password, 10);
  const created = await createUser({
    email: body.email,
    password: hashed,
    firstName: body.firstName,
    lastName: body.lastName,
  });
  const token = await signSession({ id: created.id, email: created.email, role: created.role });
  const response = NextResponse.json({ user: created }, { status: 201 });
  response.cookies.set(sessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7200,
  });
  return response;
}
