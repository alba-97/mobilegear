import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./types";

const COOKIE = "mg_session";

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET ?? "mobilegear-local-dev-secret-not-a-real-key";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: number;
  email: string;
  role: Role;
  firstName: string;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role, firstName: payload.firstName })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.sub))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function readSession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const sub = Number(payload.sub);
    if (!Number.isFinite(sub)) return null;
    return {
      sub,
      email: String(payload.email ?? ""),
      role: payload.role === "admin" ? "admin" : "user",
      firstName: String(payload.firstName ?? "")
    };
  } catch {
    return null;
  }
}

export const sessionCookieName = COOKIE;
