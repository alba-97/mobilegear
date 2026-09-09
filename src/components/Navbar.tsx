"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useCart } from "./Providers";
import { cartTotals } from "@/lib/money";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { lines } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  const count = cartTotals(lines).count;

  async function handleLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  function active(href: string): string {
    return pathname === href ? "active" : "";
  }

  return (
    <header className="nav-shell">
      <div className="container nav-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">MG</span>
          <span className="brand-name">MobileGear</span>
        </Link>
        <nav className="nav-links">
          <Link className={active("/products")} href="/products">Catalog</Link>
          <Link className={active("/cart")} href="/cart">Cart ({count})</Link>
          <Link className={active("/orders")} href="/orders">Orders</Link>
          {user?.role === "admin" && (
            <Link className={active("/admin")} href="/admin">Admin</Link>
          )}
        </nav>
        <div className="nav-user">
          {user ? (
            <>
              <Link href="/profile" className="nav-hello">Hi, {user.firstName}</Link>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">Login</Link>
              <Link href="/register" className="btn btn-primary btn-sm">Join</Link>
            </>
          )}
        </div>
      </div>
      <style jsx>{`
        .nav-shell {
          position: sticky;
          top: 0;
          z-index: 20;
          background: rgba(11, 11, 18, 0.92);
          backdrop-filter: blur(0.6rem);
          border-bottom: 1px solid var(--line);
        }
        .nav-inner {
          display: flex;
          align-items: center;
          gap: 1.2rem;
          padding-block: 0.8rem;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          text-decoration: none;
          font-weight: 900;
        }
        .brand-mark {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2.2rem;
          height: 2.2rem;
          border-radius: 0.7rem;
          background: var(--ember);
          color: #fff;
          font-family: "Archivo Black", sans-serif;
        }
        .nav-links { display: flex; gap: 1rem; margin-left: 1rem; }
        .nav-links a {
          text-decoration: none;
          color: var(--muted);
          font-size: 0.9rem;
          font-weight: 600;
        }
        .nav-links a.active, .nav-links a:hover { color: var(--ink); }
        .nav-user { margin-left: auto; display: flex; align-items: center; gap: 0.6rem; }
        .nav-hello { color: var(--muted); text-decoration: none; font-size: 0.9rem; }
        .btn-sm { padding: 0.5rem 0.9rem; font-size: 0.75rem; width: auto; }
        @media (max-width: 40rem) {
          .nav-links { display: none; }
        }
      `}</style>
    </header>
  );
}
