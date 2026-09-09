"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { CartLine, User } from "@/lib/types";
import { cartTotals } from "@/lib/money";

interface AuthState {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

interface CartState {
  lines: CartLine[];
  add: (line: CartLine) => void;
  remove: (productId: number) => void;
  setQty: (productId: number, qty: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartState>({ lines: [], add: () => {}, remove: () => {}, setQty: () => {}, clear: () => {} });

export function useCart(): CartState {
  return useContext(CartContext);
}

const CART_KEY = "mg_cart_v1";

function readStoredCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<CartLine[]>([]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = (await res.json()) as { user: User | null };
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  useEffect(() => {
    refresh();
    setLines(readStoredCart());
  }, [refresh]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(lines));
    } catch {
      return;
    }
  }, [lines]);

  const add = useCallback((line: CartLine) => {
    setLines((prev) => {
      const found = prev.find((entry) => entry.productId === line.productId);
      if (!found) return [...prev, line];
      return prev.map((entry) =>
        entry.productId === line.productId ? { ...entry, quantity: Math.min(20, entry.quantity + line.quantity) } : entry
      );
    });
  }, []);

  const remove = useCallback((productId: number) => {
    setLines((prev) => prev.filter((entry) => entry.productId !== productId));
  }, []);

  const setQty = useCallback((productId: number, qty: number) => {
    setLines((prev) =>
      prev.map((entry) => (entry.productId === productId ? { ...entry, quantity: Math.max(1, Math.min(20, qty)) } : entry))
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const authValue = useMemo(() => ({ user, loading, refresh, logout }), [user, loading, refresh, logout]);
  const cartValue = useMemo(() => ({ lines, add, remove, setQty, clear }), [lines, add, remove, setQty, clear]);
  void cartTotals(lines);

  return (
    <AuthContext.Provider value={authValue}>
      <CartContext.Provider value={cartValue}>{children}</CartContext.Provider>
    </AuthContext.Provider>
  );
}
