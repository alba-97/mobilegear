"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, useAuth } from "@/components/Providers";
import { cartTotals } from "@/lib/money";
import { formatPrice } from "@/lib/format";

const STEPS = ["Shipping", "Payment", "Review"];

export default function CheckoutPage() {
  const { lines, clear } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const totals = cartTotals(lines);
  const [step, setStep] = useState(0);
  const [address, setAddress] = useState({ street: "Calle Falsa 123", city: "Springfield", state: "SP", zipCode: "10001", country: "USA" });
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  async function placeOrder() {
    setError("");
    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })), address })
      });
      const data = (await res.json()) as { orderId?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Order failed");
      clear();
      router.push(`/checkout/success?order=${data.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order failed");
    } finally {
      setPlacing(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="container page">
        <h1>Checkout</h1>
        <p className="alert-error">Cart is empty. Add hardware before checkout.</p>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1>Checkout</h1>
      {!user && <p className="alert-error">You are checking out as guest. Login keeps your order history.</p>}
      {error && <p className="alert-error">{error}</p>}
      <ol className="steps">
        {STEPS.map((label, index) => (
          <li key={label} className={index === step ? "on" : index < step ? "done" : ""}>{index + 1}. {label}</li>
        ))}
      </ol>

      {step === 0 && (
        <section className="panel box">
          <h2>Where is this going?</h2>
          <div className="grid">
            {(Object.keys(address) as Array<keyof typeof address>).map((key) => (
              <div key={key}>
                <label className="label" htmlFor={key}>{key}</label>
                <input id={key} className="input" value={address[key]} onChange={(event) => setAddress({ ...address, [key]: event.target.value })} />
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>Continue to payment</button>
        </section>
      )}

      {step === 1 && (
        <section className="panel box">
          <h2>Mock payment - no card needed</h2>
          <p className="muted">Offline mode uses provider <strong>mock</strong>. A deterministic reference like MG-MOCK-XXXX is generated. Stripe is isolated behind the same interface and disabled without network.</p>
          <div className="mock">MG-MOCK · {formatPrice(totals.total)} · {address.city}</div>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>Back</button>
            <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>Review order</button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="panel box">
          <h2>Review and place</h2>
          <ul>
            {lines.map((line) => (
              <li key={line.productId}>{line.name} × {line.quantity} - {formatPrice(line.price * line.quantity)}</li>
            ))}
          </ul>
          <p className="total">Total {formatPrice(totals.total)} (incl. {formatPrice(totals.shipping)} shipping, {formatPrice(totals.tax)} tax)</p>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn btn-primary" onClick={placeOrder} disabled={placing}>{placing ? "Placing…" : "Place order"}</button>
          </div>
        </section>
      )}

      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1rem; }
        .steps { display: flex; gap: 0.7rem; list-style: none; padding: 0; margin: 0; }
        .steps li { flex: 1; padding: 0.7rem 1rem; border: 1px solid var(--line); border-radius: 0.8rem; color: var(--dim); }
        .steps li.on { border-color: var(--ember); color: var(--ink); }
        .steps li.done { border-color: var(--mint); color: var(--mint); }
        .box { padding: 1.4rem; display: grid; gap: 1rem; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; }
        .muted { color: var(--muted); }
        .mock { background: #0e0e16; border: 1px dashed var(--ember); border-radius: 0.8rem; padding: 1rem; font-weight: 800; }
        .row { display: flex; gap: 0.7rem; }
        ul { margin: 0; padding-left: 1.2rem; color: var(--muted); }
        .total { font-weight: 900; }
        @media (max-width: 40rem) { .grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
