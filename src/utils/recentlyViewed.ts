export interface RecentProduct {
  id: number;
  name: string;
  description: string;
  img: string;
  price: number;
  category: string;
  stock: number;
}

const KEY = "mg_recently_viewed";
const MAX = 8;

export function loadRecent(): RecentProduct[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is RecentProduct =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as RecentProduct).id === "number",
    );
  } catch {
    return [];
  }
}

export function recordView(product: RecentProduct): RecentProduct[] {
  const next = [product, ...loadRecent().filter((entry) => entry.id !== product.id)].slice(0, MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return loadRecent();
  }
  return next;
}

export function clearRecent(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    return;
  }
}
