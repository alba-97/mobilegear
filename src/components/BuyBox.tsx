"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/types";
import { useCart } from "./Providers";

export default function BuyBox({ product }: { product: Product }) {
  const { add } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const disabled = product.stock <= 0;

  function buy() {
    add({ productId: product.id, name: product.name, price: product.price, img: product.img, quantity: qty });
    router.push("/cart");
  }

  return (
    <div className="buy">
      <label className="label" htmlFor="qty">Quantity</label>
      <div className="row">
        <input id="qty" className="input" type="number" min={1} max={Math.min(20, product.stock)} value={qty} onChange={(event) => setQty(Number(event.target.value))} disabled={disabled} />
        <button type="button" className="btn btn-primary" onClick={buy} disabled={disabled}>{disabled ? "Sold out" : "Add to cart"}</button>
      </div>
      <style jsx>{`
        .buy { margin-top: 1rem; max-width: 26rem; }
        .row { display: flex; gap: 0.7rem; }
        .row .input { max-width: 6rem; }
      `}</style>
    </div>
  );
}
