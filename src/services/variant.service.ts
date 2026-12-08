import axios from "axios";
import { ProductVariant } from "../interfaces/product";

const API_URL = "/api";

export interface VariantWriteInput {
  name?: string;
  sku?: string;
  price?: number;
  stock?: number;
  img?: string;
  active?: boolean;
}

export const variantService = {
  getAll: async (productId: number): Promise<{ variants: ProductVariant[] }> => {
    const { data } = await axios.get<{ variants: ProductVariant[] }>(
      `${API_URL}/admin/products/${productId}/variants`,
      { withCredentials: true },
    );
    return data;
  },

  create: async (productId: number, input: VariantWriteInput): Promise<ProductVariant> => {
    const { data } = await axios.post<ProductVariant>(
      `${API_URL}/admin/products/${productId}/variants`,
      input,
      { withCredentials: true },
    );
    return data;
  },

  update: async (
    productId: number,
    variantId: number,
    input: VariantWriteInput,
  ): Promise<ProductVariant> => {
    const { data } = await axios.put<ProductVariant>(
      `${API_URL}/admin/products/${productId}/variants/${variantId}`,
      input,
      { withCredentials: true },
    );
    return data;
  },

  deactivate: async (productId: number, variantId: number): Promise<ProductVariant> => {
    const { data } = await axios.delete<ProductVariant>(
      `${API_URL}/admin/products/${productId}/variants/${variantId}`,
      { withCredentials: true },
    );
    return data;
  },
};
