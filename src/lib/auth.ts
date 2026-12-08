import { cookies } from "next/headers";
import { readSession, sessionCookieName } from "./session";
import { findUserById, type UserJson } from "./users";

export async function currentSession(): Promise<{
  id: number;
  email: string;
  role: string;
} | null> {
  const jar = await cookies();
  const token = jar.get(sessionCookieName)?.value;
  return readSession(token);
}

export async function currentUser(): Promise<UserJson | null> {
  const session = await currentSession();
  if (!session) return null;
  return await findUserById(session.id);
}
