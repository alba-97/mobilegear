import { getDb } from "./db";
import { nextId } from "./ids";
import { ShopError } from "./orders";
import { withTransaction } from "./tx";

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

export interface AddressDoc {
  _id: number;
  user_id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

function toJson(row: AddressDoc): AddressJson {
  return {
    id: row._id,
    label: row.label,
    street: row.street,
    city: row.city,
    state: row.state,
    zipCode: row.zip_code,
    country: row.country,
    isDefault: row.is_default === true,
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

export async function listAddresses(userId: number): Promise<AddressJson[]> {
  const db = await getDb();
  const rows = await db
    .collection<AddressDoc>("addresses")
    .find({ user_id: userId })
    .sort({ is_default: -1, _id: 1 })
    .toArray();
  return rows.map(toJson);
}

export async function createAddress(userId: number, input: AddressInput): Promise<AddressJson> {
  validateInput(input);
  return withTransaction(async (session) => {
    const db = await getDb();
    const now = new Date().toISOString();
    if (input.isDefault) {
      await db
        .collection<AddressDoc>("addresses")
        .updateMany({ user_id: userId }, { $set: { is_default: false } }, { session });
    }
    const count = await db
      .collection<AddressDoc>("addresses")
      .countDocuments({ user_id: userId }, { session });
    const isDefault = input.isDefault || count === 0;
    const _id = await nextId("addresses", session);
    const doc: AddressDoc = {
      _id,
      user_id: userId,
      label: input.label.trim(),
      street: input.street.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      zip_code: input.zipCode.trim(),
      country: input.country.trim(),
      is_default: isDefault,
      created_at: now,
      updated_at: now,
    };
    await db.collection<AddressDoc>("addresses").insertOne(doc, { session });
    return toJson(doc);
  });
}

export async function deleteAddress(userId: number, id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .collection<AddressDoc>("addresses")
    .deleteOne({ _id: id, user_id: userId });
  return result.deletedCount > 0;
}

export async function defaultAddress(userId: number): Promise<AddressJson | null> {
  const db = await getDb();
  const row = await db
    .collection<AddressDoc>("addresses")
    .findOne({ user_id: userId }, { sort: { is_default: -1, _id: 1 } });
  return row ? toJson(row) : null;
}
