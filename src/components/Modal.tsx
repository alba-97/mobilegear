"use client";

import type { ReactNode } from "react";

export default function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet panel">
        <div className="head">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <div>{children}</div>
      </div>
      <style jsx>{`
        .overlay {
          position: fixed;
          inset: 0;
          background: rgba(5, 5, 10, 0.72);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          z-index: 40;
        }
        .sheet { width: min(34rem, 100%); padding: 1.4rem; }
        .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
        .btn-sm { width: auto; padding: 0.5rem 0.9rem; font-size: 0.75rem; }
      `}</style>
    </div>
  );
}
