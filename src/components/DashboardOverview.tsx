"use client";

import React from "react";
import Link from "next/link";

interface OverviewOrder {
  id: number;
  total: number;
  status: string;
}

interface DashboardProduct {
  id: number;
  name: string;
  stock: number;
  price: number;
}

const DashboardOverview: React.FC<{ orders: OverviewOrder[]; products: DashboardProduct[] }> = ({
  orders,
  products,
}) => {
  const revenue = orders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.total, 0);
  const pending = orders.filter((order) => order.status === "pending").length;
  const lowStock = products.filter((product) => product.stock <= 5);
  const outOfStock = products.filter((product) => product.stock === 0).length;

  const stats = [
    { label: "Revenue", value: `$${revenue.toFixed(2)}`, test: "overview-revenue" },
    { label: "Pending orders", value: String(pending), test: "overview-pending" },
    { label: "Low stock", value: String(lowStock.length), test: "overview-low" },
    { label: "Out of stock", value: String(outOfStock), test: "overview-out" },
  ];

  return (
    <section data-test="dashboard-overview" className="mt-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((stat) => (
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

      {lowStock.length > 0 && (
        <div className="bg-[#13131C] border border-[#FF4500]/20 rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3">
            <h2 data-test="overview-low-heading" className="font-display font-bold text-[#F0EEFF]">
              Needs restock
            </h2>
            <Link
              href="/admin/inventory"
              data-test="overview-inventory-link"
              className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
            >
              Open inventory →
            </Link>
          </div>
          <ul className="space-y-1.5">
            {lowStock.slice(0, 5).map((product) => (
              <li
                key={product.id}
                data-test="overview-low-item"
                className="flex justify-between font-body text-sm"
              >
                <span className="text-[#9B9BAD] line-clamp-1">{product.name}</span>
                <span className={product.stock === 0 ? "text-[#FF4500]" : "text-amber-400"}>
                  {product.stock === 0 ? "Out of stock" : `${product.stock} left`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default DashboardOverview;
