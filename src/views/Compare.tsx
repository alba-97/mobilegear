"use client";

import React from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { removeFromCompare, clearCompare } from "../store/slices/compareSlice";
import { addToCart, cartPayloadForProduct } from "../store/slices/cartSlice";

const rows: Array<{
  label: string;
  render: (product: {
    name: string;
    description: string;
    price: number;
    category: string;
    stock: number;
    img: string;
  }) => React.ReactNode;
}> = [
  {
    label: "Product",
    render: (product) => <span className="text-[#F0EEFF] font-semibold">{product.name}</span>,
  },
  {
    label: "Price",
    render: (product) => (
      <span className="font-display font-bold text-[#FF4500] text-lg">
        ${product.price.toFixed(2)}
      </span>
    ),
  },
  {
    label: "Category",
    render: (product) => <span className="capitalize">{product.category}</span>,
  },
  {
    label: "Availability",
    render: (product) => (
      <span className={product.stock > 0 ? "text-emerald-400" : "text-[#FF4500]"}>
        {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
      </span>
    ),
  },
  {
    label: "Description",
    render: (product) => <span className="text-xs">{product.description}</span>,
  },
];

const Compare: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { products } = useSelector((state: RootState) => state.compare);

  if (products.length === 0) {
    return (
      <div className="min-h-screen bg-[#09090F]">
        <div className="container mx-auto px-6 py-10 text-center">
          <h1
            data-test="compare-heading"
            className="font-display font-bold text-[#F0EEFF] text-3xl mb-4"
          >
            Compare
          </h1>
          <p data-test="compare-empty" className="text-[#9B9BAD] font-body mb-6">
            Pick up to 3 products to compare side by side.
          </p>
          <Link
            href="/products"
            data-test="compare-browse"
            className="inline-block bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-sm tracking-widest uppercase px-8 py-4 rounded-xl transition-colors"
          >
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-10">
        <div className="flex justify-between items-center mb-8">
          <h1
            data-test="compare-heading"
            className="font-display font-bold text-[#F0EEFF] text-3xl"
          >
            Compare ({products.length}/3)
          </h1>
          <button
            data-test="compare-clear"
            type="button"
            onClick={() => dispatch(clearCompare())}
            className="bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#9B9BAD] font-body text-xs px-4 py-2 rounded-lg transition-colors"
          >
            Clear all
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#252535]">
          <table data-test="compare-table" className="min-w-full bg-[#13131C]">
            <thead>
              <tr className="border-b border-[#252535]">
                <th className="py-3 px-4 text-left font-body text-xs text-[#9B9BAD] uppercase tracking-wider w-32" />
                {products.map((product) => (
                  <th key={product.id} data-test="compare-column" className="py-3 px-4 min-w-52">
                    <img
                      src={product.img}
                      alt={product.name}
                      className="w-full h-32 object-cover rounded-xl mb-2"
                    />
                    <button
                      data-test="compare-remove"
                      type="button"
                      onClick={() => dispatch(removeFromCompare(product.id))}
                      className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
                    >
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252535]">
              {rows.map((row) => (
                <tr key={row.label} className="hover:bg-[#1E1E2C] transition-colors">
                  <td className="py-3 px-4 font-body text-xs text-[#9B9BAD] uppercase tracking-wider">
                    {row.label}
                  </td>
                  {products.map((product) => (
                    <td key={product.id} className="py-3 px-4 font-body text-sm text-[#9B9BAD]">
                      {row.render(product)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="py-3 px-4" />
                {products.map((product) => (
                  <td key={product.id} className="py-3 px-4">
                    <button
                      data-test="compare-add-to-cart"
                      type="button"
                      disabled={product.stock === 0}
                      onClick={() => dispatch(addToCart(cartPayloadForProduct(product)))}
                      className="w-full bg-[#C2410C] hover:bg-[#A9350A] disabled:opacity-40 disabled:cursor-not-allowed text-white font-body text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
                    >
                      Add to cart
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Compare;
