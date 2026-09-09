import type { Category, Product } from "./types";

export interface ProductQuery {
  search: string;
  category: string;
  minPrice: number | null;
  maxPrice: number | null;
  sortBy: string;
  sortOrder: string;
  page: number;
  perPage: number;
}

export const CATEGORIES: Array<{ value: string; label: string }> = [
  { value: "", label: "All categories" },
  { value: "smartphone", label: "Smartphones" },
  { value: "tablets", label: "Tablets" },
  { value: "accessories", label: "Accessories" },
  { value: "wearables", label: "Wearables" }
];

export function parseProductQuery(params: URLSearchParams): ProductQuery {
  const num = (key: string): number | null => {
    const raw = params.get(key);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const pageRaw = Number(params.get("page"));
  return {
    search: params.get("search") ?? "",
    category: params.get("category") ?? "",
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    sortBy: params.get("sortBy") ?? "name",
    sortOrder: params.get("sortOrder") === "desc" ? "desc" : "asc",
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1,
    perPage: 9
  };
}

export function applyProductQuery(products: Product[], query: ProductQuery): Product[] {
  const term = query.search.trim().toLowerCase();
  const filtered = products.filter((product) => {
    if (query.category && product.category !== (query.category as Category)) return false;
    if (query.minPrice !== null && product.price < query.minPrice) return false;
    if (query.maxPrice !== null && product.price > query.maxPrice) return false;
    if (!term) return true;
    const hay = `${product.name} ${product.brand} ${product.description}`.toLowerCase();
    return term.split(/\s+/).every((word) => hay.includes(word));
  });
  const sorted = [...filtered].sort((a, b) => {
    const dir = query.sortOrder === "desc" ? -1 : 1;
    if (query.sortBy === "price") return (a.price - b.price) * dir;
    if (query.sortBy === "rating") return (a.rating - b.rating) * dir;
    return a.name.localeCompare(b.name) * dir;
  });
  return sorted;
}

export function paginate<T>(items: T[], page: number, perPage: number): { pageItems: T[]; totalPages: number; total: number } {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * perPage;
  return { pageItems: items.slice(start, start + perPage), totalPages, total };
}
