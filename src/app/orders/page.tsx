"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Order } from "@/lib/types";
import { formatPrice, formatDateTime } from "@/lib/format";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/orders", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as { orders?: Order[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Failed");
        setOrders(data.orders ?? []);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="container page"><h1>Orders</h1><p>Loading…</p></div>;

  return (
    <div className="container page">
      <h1>Orders</h1>
      {error && <p className="alert-error">{error} - <Link href="/login">login</Link> to see history.</p>}
      {orders.length === 0 && !error ? (
        <div className="panel empty"><h2>No orders yet</h2><Link href="/products" className="btn btn-primary">Start with the catalog</Link></div>
      ) : (
        <div className="list">
          {orders.map((order) => (
            <article key={order.id} className="panel card">
              <div className="head">
                <div><strong>Order #{order.id}</strong><p>{formatDateTime(order.createdAt)} · {order.paymentRef}</p></div>
                <span className={`badge status-${order.status}`}>{order.status}</span>
              </div>
              <ul>
                {order.items.map((item) => (
                  <li key={item.id}>{item.productName} × {item.quantity} - {formatPrice(item.price * item.quantity)}</li>
                ))}
              </ul>
              <p className="total">Total {formatPrice(order.total)}</p>
            </article>
          ))}
        </div>
      )}
      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1rem; }
        .empty { padding: 2rem; display: grid; gap: 0.8rem; justify-items: start; }
        .list { display: grid; gap: 1rem; }
        .card { padding: 1.3rem; }
        .head { display: flex; justify-content: space-between; align-items: start; }
        .head p { color: var(--muted); font-size: 0.85rem; margin: 0.2rem 0 0; }
        ul { color: var(--muted); }
        .total { font-weight: 900; }
        .status-delivered { color: var(--mint); border-color: rgba(61,220,151,0.4); }
        .status-shipped { color: var(--amber); border-color: rgba(255,176,32,0.4); }
        .status-processing { color: var(--sky); border-color: rgba(94,177,255,0.4); }
        .status-pending { color: var(--muted); }
        .status-cancelled { color: var(--ember-soft); border-color: rgba(255,77,0,0.4); }
      `}</style>
    </div>
  );
}
