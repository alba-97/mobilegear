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
