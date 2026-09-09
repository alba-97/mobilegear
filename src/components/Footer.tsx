"use client";

import Link from "next/link";

export default function Footer() {
  return (
    <footer className="footer">      <div className="container footer-grid">
        <div>
          <p className="display footer-brand">MobileGear</p>
          <p className="footer-muted">Offline-first store for phones, tablets and field-tested accessories. No external keys, no surprises.</p>
        </div>
        <div className="footer-cols">
          <div>
            <p className="footer-title">Shop</p>
            <Link href="/products">Catalog</Link>
            <Link href="/products?category=smartphone">Smartphones</Link>
            <Link href="/cart">Cart</Link>
          </div>
          <div>
            <p className="footer-title">Account</p>
            <Link href="/login">Login</Link>
            <Link href="/register">Register</Link>
            <Link href="/orders">Orders</Link>
          </div>
          <div>
            <p className="footer-title">Ops</p>
            <Link href="/admin">Admin</Link>
            <Link href="/profile">Profile</Link>
          </div>
        </div>
      </div>
      <style jsx>{`
        .footer { border-top: 1px solid var(--line); margin-top: 4rem; padding: 2.5rem 0; }
        .footer-grid { display: grid; grid-template-columns: 1.2fr 1.6fr; gap: 2rem; }
        .footer-brand { font-size: 1.6rem; margin-bottom: 0.6rem; }
        .footer-muted { color: var(--muted); max-width: 26rem; }
        .footer-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
        .footer-title { color: var(--dim); text-transform: uppercase; font-size: 0.72rem; letter-spacing: 0.12em; margin: 0 0 0.6rem; }
        .footer-cols a { display: block; color: var(--muted); text-decoration: none; margin-bottom: 0.4rem; }
        .footer-cols a:hover { color: var(--ink); }
        @media (max-width: 40rem) { .footer-grid { grid-template-columns: 1fr; } }
      `}</style>
    </footer>
  );
}
