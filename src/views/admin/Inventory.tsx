"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { RootState, AppDispatch } from "../../store";
import { fetchInventory, restockProduct, setThreshold } from "../../store/slices/inventorySlice";
import AdminLayout from "../../components/AdminLayout";
import Spinner from "../../components/Spinner";

const Inventory: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { lowStock, stats, threshold, loading, error } = useSelector(
    (state: RootState) => state.inventory,
  );
  const [amounts, setAmounts] = useState<Record<number, string>>({});

  useEffect(() => {
    dispatch(fetchInventory(threshold));
  }, [dispatch, threshold]);

  const handleRestock = async (productId: number) => {
    const quantity = Number(amounts[productId] || "10");
    if (!Number.isInteger(quantity) || quantity <= 0) return;
    try {
      await dispatch(restockProduct({ productId, quantity })).unwrap();
      setAmounts((prev) => ({ ...prev, [productId]: "" }));
    } catch {
      return;
    }
  };

  if (loading) return <Spinner />;

  return (
    <AdminLayout>
      <h1
        data-test="inventory-heading"
        className="font-display font-bold text-[#F0EEFF] text-2xl mb-8"
      >
        Inventory
      </h1>

      {error && (
        <p
          data-test="inventory-error"
          className="text-center text-[#FF4500] font-body text-sm mb-6"
        >
          {error}
        </p>
      )}

      <div
        data-test="inventory-stats"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
      >
        {[
          { label: "Products", value: String(stats.products), test: "stat-products" },
          { label: "Units in stock", value: String(stats.units), test: "stat-units" },
          { label: "Out of stock", value: String(stats.outOfStock), test: "stat-out" },
          {
            label: "Inventory value",
            value: `$${stats.inventoryValue.toFixed(2)}`,
            test: "stat-value",
          },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#13131C] border border-[#252535] rounded-2xl p-5">
            <p className="text-[#9B9BAD] font-body text-xs uppercase tracking-widest">
              {stat.label}
            </p>
            <p
              data-test={stat.test}
              className="font-display font-bold text-[#F0EEFF] text-2xl mt-1"
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="font-display font-bold text-[#F0EEFF] text-lg">
          Low stock{" "}
          <span className="text-[#9B9BAD] font-body text-sm font-normal">(≤ {threshold})</span>
          <span className="block text-[#9B9BAD] font-body text-xs font-normal">
            Restock adds to the product&apos;s default option.
          </span>
        </h2>
        <select
          data-test="inventory-threshold"
          value={threshold}
          onChange={(e) => dispatch(setThreshold(Number(e.target.value)))}
          className="bg-[#13131C] border border-[#252535] text-[#9B9BAD] rounded-lg px-3 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors"
          aria-label="Low stock threshold"
        >
          {[3, 5, 10, 20].map((value) => (
            <option key={value} value={value} className="bg-[#13131C]">
              ≤ {value}
            </option>
          ))}
        </select>
      </div>

      {lowStock.length === 0 ? (
        <p data-test="inventory-healthy" className="text-center text-[#9B9BAD] font-body py-12">
          Stock levels are healthy. Nothing to restock.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#252535]">
          <table data-test="inventory-table" className="min-w-full">
            <thead>
              <tr className="bg-[#1E1E2C] border-b border-[#252535]">
                {["Product", "Category", "Price", "Stock", "Restock"].map((head) => (
                  <th
                    key={head}
                    className="py-3 px-4 text-left font-body text-xs text-[#9B9BAD] uppercase tracking-wider"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-[#13131C] divide-y divide-[#252535]">
              {lowStock.map((product) => (
                <tr
                  key={product.id}
                  data-test="inventory-row"
                  className="hover:bg-[#1E1E2C] transition-colors"
                >
                  <td
                    data-test="inventory-name"
                    className="py-3 px-4 font-body text-sm text-[#F0EEFF]"
                  >
                    {product.name}
                    <Link
                      href={`/admin/products/${product.id}/variants`}
                      className="block text-[#9B9BAD] hover:text-[#FF4500] text-xs mt-0.5"
                    >
                      Manage variants
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-body text-sm text-[#9B9BAD] capitalize">
                    {product.category}
                  </td>
                  <td className="py-3 px-4 font-display font-bold text-[#FF4500] text-sm">
                    ${product.price.toFixed(2)}
                  </td>
                  <td
                    data-test="inventory-stock"
                    className={`py-3 px-4 font-body text-sm font-semibold ${product.stock === 0 ? "text-[#FF4500]" : "text-amber-400"}`}
                  >
                    {product.stock}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        data-test="restock-qty"
                        type="number"
                        min="1"
                        max="10000"
                        value={amounts[product.id] ?? "10"}
                        onChange={(e) =>
                          setAmounts((prev) => ({ ...prev, [product.id]: e.target.value }))
                        }
                        className="w-20 bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-2 py-1.5 font-body text-xs focus:outline-none focus:border-[#FF4500] transition-colors"
                        aria-label={`Restock quantity for ${product.name}`}
                      />
                      <button
                        data-test="restock-btn"
                        type="button"
                        onClick={() => handleRestock(product.id)}
                        className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-body text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
};

export default Inventory;
