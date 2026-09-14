"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import AdminLayout from "../../components/AdminLayout";
import Spinner from "../../components/Spinner";

interface AdminReview {
  id: number;
  productId: number;
  productName: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
}

const AdminReviews: React.FC = () => {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [minRating, setMinRating] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    axios
      .get(`/api/admin/reviews?minRating=${minRating}`, { withCredentials: true })
      .then(({ data }) => {
        if (!cancelled) {
          setReviews(data.reviews ?? []);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load reviews");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [minRating]);

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this review?")) return;
    try {
      await axios.delete(`/api/reviews/${id}`, { withCredentials: true });
      setReviews((prev) => prev.filter((review) => review.id !== id));
    } catch {
      setError("Failed to delete review");
    }
  };

  if (loading) return <Spinner />;

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1
          data-test="admin-reviews-heading"
          className="font-display font-bold text-[#F0EEFF] text-2xl"
        >
          Reviews
        </h1>
        <select
          data-test="admin-reviews-filter"
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          className="bg-[#13131C] border border-[#252535] text-[#9B9BAD] rounded-lg px-3 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors"
          aria-label="Minimum rating"
        >
          {[0, 5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value} className="bg-[#13131C]">
              {value === 0 ? "All ratings" : `${value}★ & up`}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p
          data-test="admin-reviews-error"
          className="text-center text-[#FF4500] font-body text-sm mb-6"
        >
          {error}
        </p>
      )}

      {reviews.length === 0 ? (
        <p data-test="admin-reviews-empty" className="text-center text-[#7A7A8C] font-body py-12">
          No reviews match this filter.
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <article
              key={review.id}
              data-test="admin-review-card"
              className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p
                    data-test="admin-review-product"
                    className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest"
                  >
                    {review.productName}
                  </p>
                  <p className="text-[#F0EEFF] font-body font-semibold text-sm mt-1">
                    {review.title}{" "}
                    <span className="text-[#7A7A8C] font-normal text-xs">
                      by {review.author} · {"★".repeat(review.rating)}
                      {"☆".repeat(5 - review.rating)}
                    </span>
                  </p>
                </div>
                <button
                  data-test="admin-review-delete"
                  type="button"
                  onClick={() => handleDelete(review.id)}
                  className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
                >
                  Delete
                </button>
              </div>
              <p className="text-[#9B9BAD] font-body text-sm leading-relaxed">{review.body}</p>
            </article>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminReviews;
