"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface AdminLayoutProps {
  children: React.ReactNode;
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;

  const navLink = (to: string) =>
    isActive(to)
      ? "px-4 py-2 rounded-lg bg-[#FF4500] text-white font-display font-bold text-sm tracking-wide"
      : "px-4 py-2 rounded-lg text-[#7A7A8C] hover:text-[#F0EEFF] hover:bg-[#1E1E2C] font-body text-sm font-medium transition-colors";

  return (
    <div className="min-h-screen bg-[#09090F]">
      <nav className="bg-[#13131C] border-b border-[#252535]">
        <div className="container mx-auto px-6">
          <div className="flex items-center gap-2 h-14 overflow-x-auto whitespace-nowrap">
            <span
              data-test="admin-badge"
              className="text-[#7A7A8C] font-body text-xs uppercase tracking-widest mr-4"
            >
              Admin
            </span>

            <Link
              data-test="admin-nav-orders"
              href="/admin/orders"
              className={navLink("/admin/orders")}
            >
              Orders
            </Link>

            <Link
              data-test="admin-nav-products"
              href="/admin/products"
              className={navLink("/admin/products")}
            >
              Products
            </Link>

            <Link
              data-test="admin-nav-coupons"
              href="/admin/coupons"
              className={navLink("/admin/coupons")}
            >
              Coupons
            </Link>

            <Link
              data-test="admin-nav-inventory"
              href="/admin/inventory"
              className={navLink("/admin/inventory")}
            >
              Inventory
            </Link>

            <Link
              data-test="admin-nav-reports"
              href="/admin/reports"
              className={navLink("/admin/reports")}
            >
              Reports
            </Link>

            <Link
              data-test="admin-nav-users"
              href="/admin/users"
              className={navLink("/admin/users")}
            >
              Users
            </Link>

            <Link
              data-test="admin-nav-reviews"
              href="/admin/reviews"
              className={navLink("/admin/reviews")}
            >
              Reviews
            </Link>

            <Link
              data-test="admin-nav-returns"
              href="/admin/returns"
              className={navLink("/admin/returns")}
            >
              Returns
            </Link>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-8">{children}</main>
    </div>
  );
};

export default AdminLayout;
