import type { CartItem } from "./slices/cartSlice";
import { saveCart } from "../utils/cartStorage";

interface PersistableCartStore {
  getState: () => { cart: { items: CartItem[] } };
  subscribe: (listener: () => void) => () => void;
}

export function attachCartPersistence(store: PersistableCartStore): () => void {
  let lastItems = store.getState().cart.items;

  saveCart(lastItems);

  const unsubscribe = store.subscribe(() => {
    const items = store.getState().cart.items;
    if (items === lastItems) return;

    lastItems = items;
    saveCart(items);
  });

  return unsubscribe;
}
