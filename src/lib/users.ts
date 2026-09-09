import { getDb } from "./db";

export interface UserJson {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

interface UserRow {
  id: number;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export function toUserJson(row: UserRow): UserJson {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function findUserByEmail(email: string): UserRow | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email) as unknown as
    UserRow | undefined;
  return row ?? null;
}

export function findUserById(id: number): UserJson | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as
    UserRow | undefined;
  return row ? toUserJson(row) : null;
}

export function createUser(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}): UserJson {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, ?, ?, ?, 'user', ?, ?)",
    )
    .run(input.email, input.password, input.firstName, input.lastName, now, now);
  const created = findUserById(Number(result.lastInsertRowid));
  if (!created) throw new Error("Failed to create user");
  return created;
}
