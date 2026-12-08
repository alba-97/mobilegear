"use client";

import { useEffect } from "react";
import { Provider } from "react-redux";
import { store } from "../store";
import { rehydrateCart } from "../store/slices/cartSlice";
import { attachCartPersistence } from "../store/cartPersistence";
import { loadCart } from "../utils/cartStorage";

export default function ReduxProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let cancelled = false;
    let detachPersistence: (() => void) | undefined;

    const storedItems = loadCart();

    if (storedItems.length === 0) {
      detachPersistence = attachCartPersistence(store);

      return () => {
        cancelled = true;
        detachPersistence?.();
      };
    }

    const pendingRehydrate = store.dispatch(rehydrateCart(storedItems));

    pendingRehydrate
      .then(() => {
        if (cancelled) return;
        detachPersistence = attachCartPersistence(store);
      })
      .catch(() => {
        // Rehydration never rejects on storage or service errors; ignore aborts.
      });

    return () => {
      cancelled = true;
      pendingRehydrate.abort();
      detachPersistence?.();
    };
  }, []);

  return <Provider store={store}>{children}</Provider>;
}
