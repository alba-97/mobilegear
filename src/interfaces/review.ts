export interface Review {
  id: number;
  productId: number;
  userId: number;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewSummary {
  avg: number;
  count: number;
  breakdown: Record<string, number>;
}

export interface ReviewsResponse {
  reviews: Review[];
  summary: ReviewSummary;
}

export interface CreateReviewPayload {
  rating: number;
  title: string;
  body: string;
}
