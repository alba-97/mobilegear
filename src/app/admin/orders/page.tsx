"use client";

import { useEffect, useState } from "react";
import type { Order, OrderStatus } from "@/lib/types";
import { formatPrice, formatDateTime } from "@/lib/format";

const STATUSES: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      const data = (await res.json()) as { orders?: Order[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setOrders(data.orders ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function changeStatus(id: number, status: OrderStatus) {
    const res = await fetch(`/api/orders/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    if (res.ok) load();
  }

  const visible = filter === "all" ? orders : orders.filter((order) => order.status === filter);

  return (
    <div className="container page">
      <div className="head">
        <h1>Orders</h1>
        <select className="select filter" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>
      {error && <p className="alert-error">{error}</p>}
      <div className="list">
        {visible.map((order) => (
          <article key={order.id} className="panel card">
            <div className="top">
              <div><strong>Order #{order.id}</strong><p>{order.userEmail} · {formatDateTime(order.createdAt)}</p></div>
              <select className="select status" value={order.status} onChange={(event) => changeStatus(order.id, event.target.value as OrderStatus)} aria-label={`Status for order ${order.id}`}>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
            <ul>
              {order.items.map((item) => (
                <li key={item.id}>{item.productName} × {item.quantity} - {formatPrice(item.price * item.quantity)}</li>
              ))}
            </ul>
            <p className="total">{formatPrice(order.total)}</p>
          </article>
        ))}
      </div>
      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1rem; }
        .head { display: flex; justify-content: space-between; align-items: center; }
        .filter { width: auto; }
        .list { display: grid; gap: 1rem; }
        .card { padding: 1.2rem; }
        .top { display: flex; justify-content: space-between; align-items: start; }
        .top p { color: var(--muted); font-size: 0.85rem; margin: 0.2rem 0 0; }
        .status { width: auto; }
        ul { color: var(--muted); }
        .total { font-weight: 900; color: var(--ember-soft); }
      `}</style>
    </div>
  );
}
