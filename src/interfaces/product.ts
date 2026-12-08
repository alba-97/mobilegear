import { SortOrder } from "../types/common";

export interface ProductVariant {
  id: number;
  productId: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  img: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  img: string;
  price: number;
  category: string;
  stock: number;
  variants?: ProductVariant[];
  defaultVariantId?: number | null;
  /** Total variants including retired ones; public `variants` is active-only. */
  variantCount?: number;
}

export interface ProductFilters {
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  category?: string;
  outOfStock?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}

export interface PaginationData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductsResponse {
  products: Product[];
  pagination: PaginationData;
}
