import { getDb, isDuplicateKey } from "./db";
import { nextId } from "./ids";
import { ShopError } from "./orders";
import { searchRegex } from "./search";

export interface UserJson {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserDoc {
  _id: number;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface UserWithStats extends UserJson {
  orders: number;
  spent: number;
}

export function toUserJson(row: Pick<UserDoc, "_id" | "email" | "first_name" | "last_name" | "role" | "created_at" | "updated_at">): UserJson {
  return {
    id: row._id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  // Never let a non-string (e.g. a JSON object like {"$ne": null}) become a
  // Mongo filter value: this is an unauthenticated input path.
  if (typeof email !== "string" || email.trim().length === 0) return null;
  const db = await getDb();
  return db.collection<UserDoc>("users").findOne({ email });
}

export async function findUserById(id: number): Promise<UserJson | null> {
  const db = await getDb();
  const row = await db.collection<UserDoc>("users").findOne({ _id: id });
  return row ? toUserJson(row) : null;
}

export async function createUser(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}): Promise<UserJson> {
  if (
    typeof input.email !== "string" ||
    typeof input.password !== "string" ||
    typeof input.firstName !== "string" ||
    typeof input.lastName !== "string" ||
    input.email.trim().length === 0
  ) {
    throw new ShopError(400, "Missing required fields");
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const _id = await nextId("users");
  const doc: UserDoc = {
    _id,
    email: input.email,
    password: input.password,
    first_name: input.firstName,
    last_name: input.lastName,
    role: "user",
    created_at: now,
    updated_at: now,
  };
  try {
    await db.collection<UserDoc>("users").insertOne(doc);
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ShopError(400, "An account with this email already exists.");
    }
    throw error;
  }
  return toUserJson(doc);
}

export async function listUsersWithStats(search = ""): Promise<UserWithStats[]> {
  const db = await getDb();
  const pipeline: Record<string, unknown>[] = [];
  const regex = search ? searchRegex(search) : null;
  if (regex) {
    pipeline.push({
      $match: { $or: [{ email: regex }, { first_name: regex }, { last_name: regex }] },
    });
  }
  pipeline.push(
    {
      $lookup: {
        from: "orders",
        let: { userId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ["$user_id", "$$userId"] }, { $ne: ["$status", "cancelled"] }],
              },
            },
          },
          { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: "$total" } } },
        ],
        as: "orderStats",
      },
    },
    { $addFields: { __stats: { $arrayElemAt: ["$orderStats", 0] } } },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 1,
        email: 1,
        first_name: 1,
        last_name: 1,
        role: 1,
        created_at: 1,
        updated_at: 1,
        orders: { $ifNull: ["$__stats.orders", 0] },
        spent: { $ifNull: ["$__stats.spent", 0] },
      },
    },
  );
  const rows = await db
    .collection<UserDoc>("users")
    .aggregate<UserDoc & { orders: number; spent: number }>(pipeline)
    .toArray();
  return rows.map((row) => ({
    ...toUserJson(row),
    orders: row.orders,
    spent: Math.round(row.spent * 100) / 100,
  }));
}

export async function updateUserRole(
  id: number,
  role: "admin" | "user",
): Promise<UserJson | null> {
  const db = await getDb();
  const result = await db
    .collection<UserDoc>("users")
    .updateOne({ _id: id }, { $set: { role, updated_at: new Date().toISOString() } });
  if (result.matchedCount === 0) return null;
  return findUserById(id);
}

export async function updatePassword(id: number, hash: string): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .collection<UserDoc>("users")
    .updateOne({ _id: id }, { $set: { password: hash, updated_at: new Date().toISOString() } });
  return result.matchedCount > 0;
}
