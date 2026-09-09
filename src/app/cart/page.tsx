"use client";

import Link from "next/link";
import { useCart } from "@/components/Providers";
import { cartTotals, progressToFreeShipping, FREE_SHIPPING_THRESHOLD } from "@/lib/money";
import { formatPrice } from "@/lib/format";

export default function CartPage() {
  const { lines, setQty, remove, clear } = useCart();
  const totals = cartTotals(lines);
  const progress = Math.round(progressToFreeShipping(totals.subtotal) * 100);

  if (lines.length === 0) {
    return (
      <div className="container page">
        <h1>Cart</h1>
        <div className="panel empty">
          <h2>Empty loadout</h2>
          <p>Your cart is empty. Start with the top-rated hardware.</p>
          <Link href="/products" className="btn btn-primary">Browse catalog</Link>
        </div>
        <style jsx>{`
          .page { padding: 2.5rem 0; }
          .empty { padding: 2.4rem; text-align: center; display: grid; gap: 0.8rem; justify-items: center; }
        `}</style>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1>Cart ({totals.count})</h1>
      <div className="ship panel">
        <p>{totals.shipping === 0 ? "Free shipping unlocked" : `${formatPrice(FREE_SHIPPING_THRESHOLD - totals.subtotal)} away from free shipping`}</p>
        <div className="bar"><span style={{ width: `${progress}%` }} /></div>
      </div>
      <div className="cols">
        <div className="lines">
          {lines.map((line) => (
            <div key={line.productId} className="panel line">
              <div>
                <strong>{line.name}</strong>
                <p>{formatPrice(line.price)} each</p>
              </div>
              <div className="qty">
                <input className="input" type="number" min={1} max={20} value={line.quantity} onChange={(event) => setQty(line.productId, Number(event.target.value))} aria-label={`Quantity for ${line.name}`} />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(line.productId)}>Remove</button>
              </div>
              <strong>{formatPrice(line.price * line.quantity)}</strong>
            </div>
          ))}
          <button type="button" className="btn btn-ghost" onClick={clear}>Clear cart</button>
        </div>
        <aside className="panel summary">
          <h2>Summary</h2>
          <div><span>Subtotal</span><span>{formatPrice(totals.subtotal)}</span></div>
          <div><span>Shipping</span><span>{formatPrice(totals.shipping)}</span></div>
          <div><span>Tax (8%)</span><span>{formatPrice(totals.tax)}</span></div>
          <div className="total"><span>Total</span><span>{formatPrice(totals.total)}</span></div>
          <Link href="/checkout" className="btn btn-primary">Go to checkout</Link>
        </aside>
      </div>
      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1.2rem; }
        .ship { padding: 1rem 1.2rem; }
        .bar { height: 0.6rem; background: #0e0e16; border-radius: 999px; overflow: hidden; border: 1px solid var(--line); }
        .bar span { display: block; height: 100%; background: var(--ember); }
        .cols { display: grid; grid-template-columns: 1.7fr 1fr; gap: 1.2rem; align-items: start; }
        .lines { display: grid; gap: 0.9rem; }
        .line { display: grid; grid-template-columns: 1fr auto auto; gap: 1rem; align-items: center; padding: 1rem 1.2rem; }
        .qty { display: flex; gap: 0.5rem; align-items: center; }
        .qty .input { width: 5rem; }
        .btn-sm { width: auto; padding: 0.55rem 0.9rem; font-size: 0.75rem; }
        .summary { padding: 1.3rem; display: grid; gap: 0.6rem; }
        .summary div { display: flex; justify-content: space-between; color: var(--muted); }
        .summary .total { color: var(--ink); font-size: 1.15rem; font-weight: 900; border-top: 1px solid var(--line); padding-top: 0.7rem; }
        @media (max-width: 50rem) { .cols { grid-template-columns: 1fr; } .line { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
