import { SignJWT, jwtVerify } from "jose";

const SCOPE = "order_access";

function accessKey(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? "fallback_secret";
  return new TextEncoder().encode(`${secret}:order-access`);
}

export async function signOrderAccess(
  orderId: number,
  ttl: string | number = "7d",
): Promise<string> {
  return new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(orderId))
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(ttl)
    .sign(accessKey());
}

export async function readOrderAccess(token: string | undefined | null): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, accessKey(), { algorithms: ["HS256"] });
    if (payload.scope !== SCOPE) return null;
    const orderId = Number(payload.sub);
    if (!Number.isInteger(orderId) || orderId <= 0) return null;
    return orderId;
  } catch {
    return null;
  }
}
