import type { CartItem } from "../store/slices/cartSlice";

export const CART_STORAGE_KEY = "mobilegear.cart.v1";
export const CART_STORAGE_VERSION = 1;

interface CartEnvelope {
  version: number;
  items: CartItem[];
}

const getStorage = (): Storage | null => {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const removeStoredCart = (storage: Storage): void => {
  try {
    storage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (quota, disabled, private mode); ignore.
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidLine = (value: unknown): value is CartItem => {
  if (!isRecord(value)) return false;

  return (
    Number.isInteger(value.id) &&
    (value.id as number) > 0 &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    typeof value.description === "string" &&
    typeof value.img === "string" &&
    typeof value.category === "string" &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price >= 0 &&
    typeof value.stock === "number" &&
    Number.isInteger(value.stock) &&
    value.stock >= 0 &&
    typeof value.quantity === "number" &&
    Number.isFinite(value.quantity) &&
    value.quantity >= 1
  );
};

export function loadCart(): CartItem[] {
  const storage = getStorage();
  if (!storage) return [];

  let raw: string | null;
  try {
    raw = storage.getItem(CART_STORAGE_KEY);
  } catch {
    return [];
  }

  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeStoredCart(storage);
    return [];
  }

  if (
    !isRecord(parsed) ||
    typeof parsed.version !== "number" ||
    !Number.isFinite(parsed.version) ||
    parsed.version !== CART_STORAGE_VERSION ||
    !Array.isArray(parsed.items)
  ) {
    removeStoredCart(storage);
    return [];
  }

  const seen = new Set<number>();
  const items: CartItem[] = [];

  for (const entry of parsed.items) {
    if (!isValidLine(entry)) continue;
    if (seen.has(entry.id)) continue;

    seen.add(entry.id);
    items.push({ ...entry, quantity: Math.floor(entry.quantity) });
  }

  return items;
}

export function saveCart(items: CartItem[]): void {
  const storage = getStorage();
  if (!storage) return;

  if (items.length === 0) {
    removeStoredCart(storage);
    return;
  }

  const envelope: CartEnvelope = { version: CART_STORAGE_VERSION, items };

  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Storage can be full or disabled; keep the in-memory cart working.
  }
}

export function clearStoredCart(): void {
  const storage = getStorage();
  if (!storage) return;

  removeStoredCart(storage);
}
