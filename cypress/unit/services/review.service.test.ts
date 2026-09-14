import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { reviewService } from "@/services/review.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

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

describe("reviewService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches reviews with summary", async () => {
    const response = {
      data: {
        reviews: [mockReview],
        summary: { avg: 5, count: 1, breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 } },
      },
    };
    mockedAxios.get.mockResolvedValue(response);

    const result = await reviewService.getAll(1);

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/products/1/reviews");
    expect(result.reviews).toHaveLength(1);
    expect(result.summary.avg).toBe(5);
  });

  it("creates a review", async () => {
    mockedAxios.post.mockResolvedValue({ data: mockReview });

    const result = await reviewService.create(1, { rating: 5, title: "Great", body: "Loved it" });

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/products/1/reviews",
      { rating: 5, title: "Great", body: "Loved it" },
      { withCredentials: true },
    );
    expect(result.id).toBe(1);
  });

  it("deletes a review and returns its id", async () => {
    mockedAxios.delete.mockResolvedValue({});

    const result = await reviewService.remove(1);

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/reviews/1", { withCredentials: true });
    expect(result).toBe(1);
  });
});
