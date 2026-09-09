"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import Modal from "@/components/Modal";

const empty = { name: "", brand: "", description: "", price: 99, category: "accessories" as Product["category"], stock: 10, img: "/img/volt-65.svg" };

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState(empty);

  async function load() {
    const res = await fetch("/api/products", { cache: "no-store" });
    const data = (await res.json()) as { products: Product[] };
    setProducts(data.products);
  }

  useEffect(() => {
    load().catch(() => setError("Failed to load products"));
  }, []);

  function startCreate() {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  }

  function startEdit(product: Product) {
    setEditing(product.id);
    setForm({ name: product.name, brand: product.brand, description: product.description, price: product.price, category: product.category, stock: product.stock, img: product.img });
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const method = editing ? "PUT" : "POST";
    const url = editing ? `/api/products/${editing}` : "/api/products";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Save failed");
      return;
    }
    setOpen(false);
    load();
  }

  async function remove(id: number) {
    if (!confirm("Delete this product?")) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="container page">
      <div className="head">
        <h1>Products</h1>
        <button type="button" className="btn btn-primary" onClick={startCreate}>New product</button>
      </div>
      {error && <p className="alert-error">{error}</p>}
      <div className="panel box">
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.category}</td>
                  <td>{formatPrice(product.price)}</td>
                  <td>{product.stock}</td>
                  <td className="actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(product)}>Edit</button>
                    <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => remove(product.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Modal open={open} title={editing ? `Edit #${editing}` : "New product"} onClose={() => setOpen(false)}>
        <form onSubmit={save} className="form">
          <label className="label" htmlFor="name">Name</label>
          <input id="name" className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <div className="grid">
            <div>
              <label className="label" htmlFor="brand">Brand</label>
              <input id="brand" className="input" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="category">Category</label>
              <select id="category" className="select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Product["category"] })}>
                <option value="smartphone">Smartphones</option>
                <option value="tablets">Tablets</option>
                <option value="accessories">Accessories</option>
                <option value="wearables">Wearables</option>
              </select>
            </div>
          </div>
          <div className="grid">
            <div>
              <label className="label" htmlFor="price">Price</label>
              <input id="price" className="input" type="number" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} required />
            </div>
            <div>
              <label className="label" htmlFor="stock">Stock</label>
              <input id="stock" className="input" type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} required />
            </div>
          </div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" className="textarea" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
          <button type="submit" className="btn btn-primary">{editing ? "Update" : "Create"}</button>
        </form>
      </Modal>
      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1rem; }
        .head { display: flex; justify-content: space-between; align-items: center; }
        .box { padding: 1rem; }
        .actions { display: flex; gap: 0.4rem; }
        .btn-sm { width: auto; padding: 0.45rem 0.8rem; font-size: 0.72rem; }
        .danger { color: var(--ember-soft); }
        .form { display: grid; gap: 0.6rem; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
      `}</style>
    </div>
  );
}
