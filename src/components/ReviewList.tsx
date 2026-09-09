"use client";

import type { Review } from "@/lib/types";
import { formatDate } from "@/lib/format";

export default function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return <p className="muted">No reviews yet. Be the first from the field.</p>;
  return (
    <div className="list">
      {reviews.map((review) => (
        <article key={review.id} className="item">
          <div className="head">
            <strong>{review.author}</strong>
            <span>★ {review.rating} · {formatDate(review.createdAt)}</span>
          </div>
          <h4>{review.title}</h4>
          <p>{review.body}</p>
        </article>
      ))}
      <style jsx>{`
        .muted { color: var(--muted); }
        .list { display: grid; gap: 0.9rem; margin-bottom: 1.2rem; }
        .item { border: 1px solid var(--line); border-radius: 0.8rem; padding: 0.9rem 1rem; }
        .head { display: flex; justify-content: space-between; color: var(--muted); font-size: 0.85rem; margin-bottom: 0.3rem; }
        h4 { margin: 0 0 0.3rem; }
        p { margin: 0; color: var(--muted); }
      `}</style>
    </div>
  );
}
