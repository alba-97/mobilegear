import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import reviewReducer from "@/store/slices/reviewSlice";
import Reviews from "@/components/Reviews";
import { reviewService } from "@/services/review.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/review.service");
const mockedService = vi.mocked(reviewService, true);

const mockReview = {
  id: 1,
  productId: 1,
  userId: 2,
  author: "Regular U.",
  rating: 5,
  title: "Great phone",
  body: "Loved every bit of it",
  createdAt: "2026-01-28T10:00:00.000Z",
  updatedAt: "2026-01-28T10:00:00.000Z",
};

const summary = {
  avg: 4.5,
  count: 2,
  breakdown: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
};

const user: User = {
  id: 2,
  firstName: "Regular",
  lastName: "User",
  email: "user@test.com",
  role: "user",
};

const createStore = (authUser: User | null = null) =>
  configureStore({
    reducer: { auth: authReducer, reviews: reviewReducer },
    preloadedState: {
      auth: { user: authUser, isAuthenticated: !!authUser, isLoading: false, error: null },
      reviews: {
        reviews: [],
        summary: { avg: 0, count: 0, breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } },
        loading: false,
        error: null,
      },
    },
  });

const renderWith = (authUser: User | null = null) =>
  render(
    <Provider store={createStore(authUser)}>
      <Reviews productId={1} />
    </Provider>,
  );

describe("Reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ reviews: [mockReview], summary });
  });

  it("renders summary with average and count", async () => {
    renderWith(user);
    expect(await screen.findByTestId("rating-avg")).toHaveTextContent("4.5");
    expect(screen.getByTestId("rating-count")).toHaveTextContent("2 reviews");
  });

  it("renders review cards", async () => {
    renderWith(user);
    expect(await screen.findByTestId("review-card")).toBeInTheDocument();
    expect(screen.getByTestId("review-title")).toHaveTextContent("Great phone");
  });

  it("shows login hint for guests", async () => {
    renderWith(null);
    await screen.findByTestId("reviews-section");
    expect(screen.getByTestId("review-login-hint")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" }).className).toContain("underline");
  });

  it("submits a review and clears the form", async () => {
    mockedService.create.mockResolvedValue({ ...mockReview, id: 2, title: "Fresh" });
    renderWith(user);
    await screen.findByTestId("review-form");

    fireEvent.change(screen.getByTestId("review-title-input"), { target: { value: "Fresh" } });
    fireEvent.change(screen.getByTestId("review-body-input"), {
      target: { value: "A solid device" },
    });
    fireEvent.click(screen.getByTestId("review-submit"));

    expect(await screen.findByText("Fresh")).toBeInTheDocument();
    expect(screen.getByTestId("review-title-input")).toHaveValue("");
  });

  it("deletes own review after confirm", async () => {
    window.confirm = vi.fn(() => true);
    mockedService.remove.mockResolvedValue(1);
    renderWith(user);
    await screen.findByTestId("review-delete");

    fireEvent.click(screen.getByTestId("review-delete"));

    await waitFor(() => expect(screen.queryByText("Great phone")).not.toBeInTheDocument());
  });
});
