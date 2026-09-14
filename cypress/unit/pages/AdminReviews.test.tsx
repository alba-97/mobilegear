import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import AdminReviews from "@/views/admin/Reviews";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockReviews = [
  {
    id: 1,
    productId: 1,
    productName: "Phone",
    author: "Regular User",
    rating: 5,
    title: "Great",
    body: "Loved it",
    createdAt: "2026-01-28T10:00:00.000Z",
    updatedAt: "2026-01-28T10:00:00.000Z",
  },
];

describe("Admin Reviews page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockResolvedValue({ data: { reviews: mockReviews } });
    window.confirm = vi.fn(() => true);
  });

  it("lists reviews with product names", async () => {
    render(<AdminReviews />);
    expect(await screen.findByTestId("admin-reviews-heading")).toBeInTheDocument();
    expect(await screen.findByTestId("admin-review-product")).toHaveTextContent("Phone");
  });

  it("filters by minimum rating", async () => {
    render(<AdminReviews />);
    await screen.findByTestId("admin-review-card");

    fireEvent.change(screen.getByTestId("admin-reviews-filter"), { target: { value: "5" } });

    expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/admin/reviews?minRating=5", {
      withCredentials: true,
    });
  });

  it("deletes a review after confirm", async () => {
    mockedAxios.delete.mockResolvedValue({});
    render(<AdminReviews />);
    await screen.findByTestId("admin-review-card");

    fireEvent.click(screen.getByTestId("admin-review-delete"));

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/reviews/1", { withCredentials: true });
    expect(await screen.findByTestId("admin-reviews-empty")).toBeInTheDocument();
  });
});
