import { getDb, isDuplicateKey } from "./db";
import { nextId } from "./ids";
import { ShopError } from "./orders";

export interface ReviewJson {
  id: number;
  productId: number;
  userId: number;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDoc {
  _id: number;
  product_id: number;
  user_id: number;
  rating: number;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface AdminReviewJson {
  id: number;
  productId: number;
  userId: number;
  productName: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

function productAuthor(first: string, last: string): string {
  return `${first} ${last.slice(0, 1)}.`;
}

export interface ReviewSummary {
  avg: number;
  count: number;
  breakdown: Record<string, number>;
}

const EMPTY_SUMMARY: ReviewSummary = {
  avg: 0,
  count: 0,
  breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
};

export async function reviewSummary(productId: number): Promise<ReviewSummary> {
  const db = await getDb();
  const rows = await db
    .collection<ReviewDoc>("reviews")
    .aggregate<{ _id: number; count: number }>([
      { $match: { product_id: productId } },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ])
    .toArray();
  if (rows.length === 0) return { ...EMPTY_SUMMARY, breakdown: { ...EMPTY_SUMMARY.breakdown } };
  const breakdown: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let total = 0;
  let count = 0;
  for (const row of rows) {
    breakdown[String(row._id)] = row.count;
    total += row._id * row.count;
    count += row.count;
  }
  return { avg: Math.round((total / count) * 10) / 10, count, breakdown };
}

export async function listReviews(
  productId: number,
): Promise<{ reviews: ReviewJson[]; summary: ReviewSummary }> {
  const db = await getDb();
  const rows = await db
    .collection<ReviewDoc>("reviews")
    .find({ product_id: productId })
    .sort({ _id: -1 })
    .toArray();
  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const users = userIds.length
    ? await db
        .collection<{ _id: number; first_name: string; last_name: string }>("users")
        .find(
          { _id: { $in: userIds } },
          { projection: { first_name: 1, last_name: 1 } },
        )
        .toArray()
    : [];
  const authors = new Map(
    users.map((user) => [user._id, productAuthor(user.first_name, user.last_name)]),
  );
  const reviews: ReviewJson[] = [];
  for (const row of rows) {
    const author = authors.get(row.user_id);
    if (!author) continue;
    reviews.push({
      id: row._id,
      productId: row.product_id,
      userId: row.user_id,
      author,
      rating: row.rating,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  return { reviews, summary: await reviewSummary(productId) };
}

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
}

export async function createReview(
  productId: number,
  userId: number,
  input: ReviewInput,
): Promise<ReviewJson> {
  const db = await getDb();
  const product = await db
    .collection<{ _id: number }>("products")
    .findOne({ _id: productId }, { projection: { _id: 1 } });
  if (!product) throw new ShopError(404, `Product with id ${productId} not found`);
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new ShopError(400, "Rating must be an integer between 1 and 5");
  }
  if (!input.title || input.title.trim().length < 3) {
    throw new ShopError(400, "Title must be at least 3 characters");
  }
  if (!input.body || input.body.trim().length < 4) {
    throw new ShopError(400, "Review must be at least 4 characters");
  }
  const existing = await db
    .collection<ReviewDoc>("reviews")
    .findOne({ product_id: productId, user_id: userId });
  if (existing) throw new ShopError(409, "You already reviewed this product");
  const now = new Date().toISOString();
  const _id = await nextId("reviews");
  const doc: ReviewDoc = {
    _id,
    product_id: productId,
    user_id: userId,
    rating: input.rating,
    title: input.title.trim(),
    body: input.body.trim(),
    created_at: now,
    updated_at: now,
  };
  try {
    await db.collection<ReviewDoc>("reviews").insertOne(doc);
  } catch (error) {
    if (isDuplicateKey(error)) throw new ShopError(409, "You already reviewed this product");
    throw error;
  }
  const user = await db
    .collection<{ _id: number; first_name: string; last_name: string }>("users")
    .findOne({ _id: userId }, { projection: { first_name: 1, last_name: 1 } });
  return {
    id: _id,
    productId,
    userId,
    author: user ? productAuthor(user.first_name, user.last_name) : "",
    rating: doc.rating,
    title: doc.title,
    body: doc.body,
    createdAt: now,
    updatedAt: now,
  };
}

export async function deleteReview(
  reviewId: number,
  userId: number,
  isAdmin: boolean,
): Promise<boolean> {
  const db = await getDb();
  const row = await db.collection<ReviewDoc>("reviews").findOne({ _id: reviewId });
  if (!row) return false;
  if (!isAdmin && row.user_id !== userId) return false;
  const result = isAdmin
    ? await db.collection<ReviewDoc>("reviews").deleteOne({ _id: reviewId })
    : await db
        .collection<ReviewDoc>("reviews")
        .deleteOne({ _id: reviewId, user_id: userId });
  return result.deletedCount > 0;
}

interface AdminReviewRow extends ReviewDoc {
  product_name: string;
  author: string;
}

export async function listReviewsForAdmin(minRating: number): Promise<AdminReviewJson[]> {
  const db = await getDb();
  const rows = await db
    .collection<ReviewDoc>("reviews")
    .aggregate<AdminReviewRow>([
      { $match: { rating: { $gte: minRating } } },
      {
        $lookup: {
          from: "products",
          localField: "product_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $sort: { _id: -1 } },
      { $limit: 100 },
      {
        $project: {
          _id: 1,
          product_id: 1,
          user_id: 1,
          rating: 1,
          title: 1,
          body: 1,
          created_at: 1,
          updated_at: 1,
          product_name: "$product.name",
          author: { $concat: ["$user.first_name", " ", "$user.last_name"] },
        },
      },
    ])
    .toArray();
  return rows.map((row) => ({
    id: row._id,
    productId: row.product_id,
    userId: row.user_id,
    productName: row.product_name,
    author: row.author,
    rating: row.rating,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
