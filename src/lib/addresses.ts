import { getDb } from "./db";
import { ShopError } from "./orders";

export interface AddressJson {
  id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AddressRow {
  id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

function toJson(row: AddressRow): AddressJson {
  return {
    id: row.id,
    label: row.label,
    street: row.street,
    city: row.city,
    state: row.state,
    zipCode: row.zip_code,
    country: row.country,
    isDefault: row.is_default === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface AddressInput {
  label: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

function validateInput(input: AddressInput): void {
  if (!input.street || input.street.trim().length < 3)
    throw new ShopError(400, "Street is required");
  if (!input.city || input.city.trim().length < 2) throw new ShopError(400, "City is required");
  if (!input.state || input.state.trim().length < 2) throw new ShopError(400, "State is required");
  if (!input.zipCode || input.zipCode.trim().length < 3)
    throw new ShopError(400, "ZIP code is required");
  if (!input.country || input.country.trim().length < 2)
    throw new ShopError(400, "Country is required");
}

export function listAddresses(userId: number): AddressJson[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id ASC")
    .all(userId) as unknown as AddressRow[];
  return rows.map(toJson);
}

export function createAddress(userId: number, input: AddressInput): AddressJson {
  validateInput(input);
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN;");
  try {
    if (input.isDefault) {
      db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(userId);
    }
    const count = (
      db
        .prepare("SELECT COUNT(*) AS count FROM addresses WHERE user_id = ?")
        .get(userId) as unknown as {
        count: number;
      }
    ).count;
    const isDefault = input.isDefault || count === 0 ? 1 : 0;
    const id = Number(
      db
        .prepare(
          "INSERT INTO addresses (user_id, label, street, city, state, zip_code, country, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          userId,
          input.label.trim(),
          input.street.trim(),
          input.city.trim(),
          input.state.trim(),
          input.zipCode.trim(),
          input.country.trim(),
          isDefault,
          now,
          now,
        ).lastInsertRowid,
    );
    db.exec("COMMIT;");
    const created = db
      .prepare("SELECT * FROM addresses WHERE id = ?")
      .get(id) as unknown as AddressRow;
    return toJson(created);
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

export function deleteAddress(userId: number, id: number): boolean {
  const result = getDb()
    .prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?")
    .run(id, userId);
  return Number(result.changes) > 0;
}

export function defaultAddress(userId: number): AddressJson | null {
  const row = getDb()
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id ASC LIMIT 1")
    .get(userId) as unknown as AddressRow | undefined;
  return row ? toJson(row) : null;
}
