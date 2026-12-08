"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { fetchReviews, submitReview, removeReview } from "../store/slices/reviewSlice";
import Spinner from "./Spinner";

const inputClass =
  "w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]";

function Stars({ value }: { value: number }) {
  return (
    <span
      className="text-[#FF4500] font-body text-sm tracking-tight"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= Math.round(value) ? "" : "opacity-25"}>
          ★
        </span>
      ))}
    </span>
  );
}

const Reviews: React.FC<{ productId: number }> = ({ productId }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { reviews, summary, loading, error } = useSelector((state: RootState) => state.reviews);
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    dispatch(fetchReviews(productId));
  }, [dispatch, productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dispatch(submitReview({ productId, payload: { rating, title, body } })).unwrap();
      setTitle("");
      setBody("");
      setRating(5);
    } catch {
      return;
    }
  };

  const handleDelete = (id: number) => {
    if (window.confirm("Delete this review?")) dispatch(removeReview(id));
  };

  return (
    <section data-test="reviews-section" className="max-w-5xl mx-auto mt-12">
      <h2
        data-test="reviews-heading"
        className="font-display font-bold text-[#F0EEFF] text-2xl mb-6"
      >
        Reviews
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-[#13131C] border border-[#252535] rounded-2xl p-6 text-center">
          <p data-test="rating-avg" className="font-display font-bold text-[#F0EEFF] text-5xl">
            {summary.count > 0 ? summary.avg.toFixed(1) : "-"}
          </p>
          <div className="mt-2 flex justify-center">
            <Stars value={summary.avg} />
          </div>
          <p data-test="rating-count" className="text-[#9B9BAD] font-body text-sm mt-2">
            {summary.count === 0
              ? "No reviews yet"
              : `${summary.count} review${summary.count === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="md:col-span-2 bg-[#13131C] border border-[#252535] rounded-2xl p-6">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.breakdown[String(star)] ?? 0;
            const pct = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-3 mb-2 last:mb-0">
                <span className="text-[#9B9BAD] font-body text-xs w-8">{star} ★</span>
                <div className="flex-1 h-2 bg-[#09090F] rounded-full overflow-hidden">
                  <div
                    data-test={`rating-bar-${star}`}
                    className="h-full bg-[#FF4500] rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[#9B9BAD] font-body text-xs w-10 text-right">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {loading && <Spinner />}
      {error && (
        <p data-test="reviews-error" className="text-center text-[#FF4500] font-body text-sm mb-6">
          {error}
        </p>
      )}

      <div className="space-y-4 mb-8">
        {reviews.map((review) => (
          <article
            key={review.id}
            data-test="review-card"
            className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
          >
            <div className="flex justify-between items-start mb-2">
              <div>
                <p
                  data-test="review-author"
                  className="text-[#F0EEFF] font-body font-semibold text-sm"
                >
                  {review.author}
                </p>
                <p className="text-[#9B9BAD] font-body text-xs mt-0.5">
                  {new Date(review.createdAt).toLocaleDateString()}
                </p>
              </div>
              <Stars value={review.rating} />
            </div>
            <h3 data-test="review-title" className="text-[#F0EEFF] font-body font-semibold mt-2">
              {review.title}
            </h3>
            <p
              data-test="review-body"
              className="text-[#9B9BAD] font-body text-sm mt-1 leading-relaxed"
            >
              {review.body}
            </p>
            {isAuthenticated && (user?.role === "admin" || user?.id === review.userId) && (
              <button
                data-test="review-delete"
                type="button"
                onClick={() => handleDelete(review.id)}
                className="mt-3 text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
              >
                Delete
              </button>
            )}
          </article>
        ))}
      </div>

      {isAuthenticated ? (
        <form
          data-test="review-form"
          onSubmit={handleSubmit}
          className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
        >
          <h3 className="font-display font-bold text-[#F0EEFF] text-lg mb-5">Write a review</h3>
          <div className="mb-4">
            <label
              htmlFor="review-rating"
              className="block text-xs font-medium text-[#9B9BAD] mb-1.5 font-body uppercase tracking-wider"
            >
              Rating
            </label>
            <select
              data-test="review-rating"
              id="review-rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className={inputClass + " appearance-none max-w-40"}
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value} className="bg-[#13131C]">
                  {value} star{value === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-4">
            <label
              htmlFor="review-title-input"
              className="block text-xs font-medium text-[#9B9BAD] mb-1.5 font-body uppercase tracking-wider"
            >
              Title
            </label>
            <input
              data-test="review-title-input"
              id="review-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              placeholder="Sum it up"
              required
              minLength={3}
            />
          </div>
          <div className="mb-4">
            <label
              htmlFor="review-body-input"
              className="block text-xs font-medium text-[#9B9BAD] mb-1.5 font-body uppercase tracking-wider"
            >
              Review
            </label>
            <textarea
              data-test="review-body-input"
              id="review-body-input"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={inputClass + " resize-none"}
              rows={4}
              placeholder="What did you like? What could be better?"
              required
              minLength={4}
            />
          </div>
          <button
            data-test="review-submit"
            type="submit"
            className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-sm tracking-widest uppercase px-6 py-3 rounded-lg transition-colors"
          >
            Publish review
          </button>
        </form>
      ) : (
        <p data-test="review-login-hint" className="text-center text-[#9B9BAD] font-body text-sm">
          <Link
            href="/login"
            className="text-[#FF4500] underline underline-offset-2 hover:text-[#FF6B47] transition-colors"
          >
            Log in
          </Link>{" "}
          to write a review.
        </p>
      )}
    </section>
  );
};

export default Reviews;
