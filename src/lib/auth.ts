import { cookies } from "next/headers";
import { readSession, sessionCookieName } from "./session";
import { findUserById } from "./users-orders";

export async function currentUser() {
  const jar = cookies();
  const token = jar.get(sessionCookieName)?.value;
  const payload = await readSession(token);
  if (!payload) return null;
  return findUserById(payload.sub);
}
