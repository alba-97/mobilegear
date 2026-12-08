import { SignJWT, jwtVerify } from "jose";

const COOKIE = "token";

function secretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? "fallback_secret";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  id: number;
  email: string;
  role: string;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.id))
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secretKey());
}

/**
 * One definition of the session cookie attributes, shared by login, register and
 * logout. Browsers only delete a cookie when name, path, domain and the security
 * attributes match the ones used when it was set, so logout must reuse this.
 */
export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}

export async function readSession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const id = Number(payload.sub);
    if (!Number.isFinite(id)) return null;
    return {
      id,
      email: String(payload.email ?? ""),
      role: String(payload.role ?? "user"),
    };
  } catch {
    return null;
  }
}

export const sessionCookieName = COOKIE;
