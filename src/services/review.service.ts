import axios from "axios";
import { Review, ReviewsResponse, CreateReviewPayload } from "../interfaces/review";

const API_URL = "/api";

export const reviewService = {
  getAll: async (productId: number): Promise<ReviewsResponse> => {
    const { data } = await axios.get<ReviewsResponse>(`${API_URL}/products/${productId}/reviews`);
    return data;
  },

  create: async (productId: number, payload: CreateReviewPayload): Promise<Review> => {
    const { data } = await axios.post<Review>(`${API_URL}/products/${productId}/reviews`, payload, {
      withCredentials: true,
    });
    return data;
  },

  remove: async (reviewId: number): Promise<number> => {
    await axios.delete(`${API_URL}/reviews/${reviewId}`, { withCredentials: true });
    return reviewId;
  },
};
