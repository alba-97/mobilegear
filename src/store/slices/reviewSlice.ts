import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import {
  Review,
  ReviewsResponse,
  ReviewSummary,
  CreateReviewPayload,
} from "../../interfaces/review";
import { reviewService } from "../../services/review.service";

interface ReviewState {
  reviews: Review[];
  summary: ReviewSummary;
  loading: boolean;
  error: string | null;
}

const initialState: ReviewState = {
  reviews: [],
  summary: { avg: 0, count: 0, breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } },
  loading: false,
  error: null,
};

export const fetchReviews = createAsyncThunk<ReviewsResponse, number>(
  "reviews/fetchReviews",
  async (productId) => reviewService.getAll(productId),
);

export const submitReview = createAsyncThunk(
  "reviews/submitReview",
  async (
    { productId, payload }: { productId: number; payload: CreateReviewPayload },
    { rejectWithValue },
  ) => {
    try {
      return await reviewService.create(productId, payload);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to submit review");
      }
      return rejectWithValue("Failed to submit review");
    }
  },
);

export const removeReview = createAsyncThunk(
  "reviews/removeReview",
  async (reviewId: number, { rejectWithValue }) => {
    try {
      return await reviewService.remove(reviewId);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to delete review");
      }
      return rejectWithValue("Failed to delete review");
    }
  },
);

const reviewSlice = createSlice({
  name: "reviews",
  initialState,
  reducers: {
    clearReviews: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchReviews.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchReviews.fulfilled, (state, action) => {
        state.loading = false;
        state.reviews = action.payload.reviews || [];
        state.summary = action.payload.summary;
      })
      .addCase(fetchReviews.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch reviews";
      })
      .addCase(submitReview.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(submitReview.fulfilled, (state, action) => {
        state.loading = false;
        state.reviews.unshift(action.payload);
      })
      .addCase(submitReview.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(removeReview.fulfilled, (state, action) => {
        state.reviews = state.reviews.filter((review) => review.id !== action.payload);
      })
      .addCase(removeReview.rejected, (state, action) => {
        state.error = action.payload as string;
      });
  },
});

export type { Review };
export const { clearReviews } = reviewSlice.actions;
export default reviewSlice.reducer;
