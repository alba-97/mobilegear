import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError } from "axios";
import { configureStore } from "@reduxjs/toolkit";
import reviewReducer, {
  fetchReviews,
  submitReview,
  removeReview,
} from "@/store/slices/reviewSlice";
import { reviewService } from "@/services/review.service";

vi.mock("@/services/review.service");
const mockedService = vi.mocked(reviewService, true);

const mockReview = {
  id: 1,
  productId: 1,
  userId: 2,
  author: "Regular U.",
  rating: 5,
  title: "Great",
  body: "Loved it",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const summary = { avg: 5, count: 1, breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 } };

const createStore = () =>
  configureStore({
    reducer: { reviews: reviewReducer },
  });

describe("reviewSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches reviews and summary", async () => {
    mockedService.getAll.mockResolvedValue({ reviews: [mockReview], summary });
    const store = createStore();

    await store.dispatch(fetchReviews(1));

    expect(store.getState().reviews.reviews).toHaveLength(1);
    expect(store.getState().reviews.summary.avg).toBe(5);
    expect(store.getState().reviews.loading).toBe(false);
  });

  it("prepends a submitted review", async () => {
    mockedService.getAll.mockResolvedValue({ reviews: [], summary });
    mockedService.create.mockResolvedValue(mockReview);
    const store = createStore();
    await store.dispatch(fetchReviews(1));

    await store.dispatch(
      submitReview({ productId: 1, payload: { rating: 5, title: "Great", body: "Loved it" } }),
    );

    expect(store.getState().reviews.reviews[0].id).toBe(1);
  });

  it("stores submit errors", async () => {
    const axiosError = new AxiosError("Request failed");
    axiosError.response = {
      data: { message: "You already reviewed this product" },
    } as never;
    mockedService.create.mockRejectedValue(axiosError);
    const store = createStore();

    await store.dispatch(
      submitReview({ productId: 1, payload: { rating: 5, title: "Great", body: "Loved it" } }),
    );

    expect(store.getState().reviews.error).toContain("already reviewed");
  });

  it("removes a deleted review", async () => {
    mockedService.getAll.mockResolvedValue({ reviews: [mockReview], summary });
    mockedService.remove.mockResolvedValue(1);
    const store = createStore();
    await store.dispatch(fetchReviews(1));

    await store.dispatch(removeReview(1));

    expect(store.getState().reviews.reviews).toHaveLength(0);
  });
});
