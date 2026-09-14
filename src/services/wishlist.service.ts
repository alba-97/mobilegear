import axios from "axios";
import { Product } from "../interfaces/product";

export interface WishlistEntry {
  id: number;
  productId: number;
  createdAt: string;
  product: Product | null;
}

export interface WishlistResponse {
  items: WishlistEntry[];
  ids: number[];
}

const API_URL = "/api";

export const wishlistService = {
  getAll: async (): Promise<WishlistResponse> => {
    const { data } = await axios.get<WishlistResponse>(`${API_URL}/wishlist`, {
      withCredentials: true,
    });
    return data;
  },

  add: async (productId: number): Promise<WishlistResponse> => {
    const { data } = await axios.post<WishlistResponse>(
      `${API_URL}/wishlist`,
      { productId },
      { withCredentials: true },
    );
    return data;
  },

  remove: async (productId: number): Promise<void> => {
    await axios.delete(`${API_URL}/wishlist/${productId}`, { withCredentials: true });
  },
};
