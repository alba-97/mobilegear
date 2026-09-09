"use client";

import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatPrice, stockLabel } from "@/lib/format";

export default function ProductCard({ product }: { product: Product }) {
  const low = product.stock <= 5;
  return (
    <Link href={`/products/${product.id}`} className="card">
      <div className="art">
        <span className="art-letter">{product.name.charAt(0)}</span>
        <span className={`badge ${low ? "badge-low" : "badge-ok"}`}>{stockLabel(product.stock)}</span>
      </div>
      <div className="body">
        <p className="brand">{product.brand} · {product.category}</p>
        <h3 className="name">{product.name}</h3>
        <div className="row">
          <span className="price">{formatPrice(product.price)}</span>
          <span className="rating">★ {product.rating.toFixed(1)}</span>
        </div>
      </div>
      <style jsx>{`
        .card {
          display: block;
          text-decoration: none;
          background: var(--panel);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          overflow: hidden;
          transition: border-color 0.15s ease, transform 0.12s ease;
        }
        .card:hover { border-color: var(--ember); transform: translateY(-2px); }
        .art {
          position: relative;
          height: 9rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #1e1e2c, #12121b 60%, rgba(255, 77, 0, 0.22));
        }
        .art-letter { font-family: "Archivo Black", sans-serif; font-size: 3.4rem; color: rgba(242, 239, 255, 0.9); }
        .badge { position: absolute; top: 0.7rem; left: 0.7rem; background: #0e0e16; }
        .badge-ok { color: var(--mint); border-color: rgba(61, 220, 151, 0.4); }
        .badge-low { color: var(--amber); border-color: rgba(255, 176, 32, 0.45); }
        .body { padding: 1rem 1.1rem 1.2rem; }
        .brand { color: var(--dim); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.1em; margin: 0 0 0.35rem; }
        .name { font-size: 1.05rem; margin: 0 0 0.7rem; }
        .row { display: flex; align-items: center; justify-content: space-between; }
        .price { color: var(--ember-soft); font-weight: 800; }
        .rating { color: var(--muted); font-size: 0.85rem; }
      `}</style>
    </Link>
  );
}
