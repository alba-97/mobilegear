"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReviewForm({ productId }: { productId: number }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch(`/api/products/${productId}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, title, body })
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Could not save review");
      return;
    }
    setTitle("");
    setBody("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="form">
      <h3>Write a field note</h3>
      {error && <p className="alert-error">{error}</p>}
      <div className="row">
        <div>
          <label className="label" htmlFor="rating">Rating</label>
          <select id="rating" className="select" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>{value} stars</option>
            ))}
          </select>
        </div>
        <div className="grow">
          <label className="label" htmlFor="title">Title</label>
          <input id="title" className="input" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={3} />
        </div>
      </div>
      <label className="label" htmlFor="body">Note</label>
      <textarea id="body" className="textarea" rows={3} value={body} onChange={(event) => setBody(event.target.value)} required minLength={4} />
      <button type="submit" className="btn btn-ghost">Publish review</button>
      <style jsx>{`
        .form { border-top: 1px solid var(--line); padding-top: 1rem; display: grid; gap: 0.7rem; }
        .row { display: grid; grid-template-columns: 10rem 1fr; gap: 0.7rem; }
      `}</style>
    </form>
  );
}
