"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ProductQuery } from "@/lib/filters";

export default function CatalogFilters({ categories, initial }: { categories: Array<{ value: string; label: string }>; initial: ProductQuery }) {
  const router = useRouter();
  const [search, setSearch] = useState(initial.search);
  const [category, setCategory] = useState(initial.category);
  const [minPrice, setMinPrice] = useState(initial.minPrice === null ? "" : String(initial.minPrice));
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice === null ? "" : String(initial.maxPrice));

  function apply(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    params.set("sortBy", initial.sortBy);
    params.set("sortOrder", initial.sortOrder);
    params.set("page", "1");
    router.push(`/products?${params.toString()}`);
  }

  function sort(field: string) {
    const params = new URLSearchParams(window.location.search);
    const nextOrder = params.get("sortBy") === field && params.get("sortOrder") !== "desc" ? "desc" : "asc";
    params.set("sortBy", field);
    params.set("sortOrder", nextOrder);
    params.set("page", "1");
    router.push(`/products?${params.toString()}`);
  }

  return (
    <form onSubmit={apply} className="panel filters">
      <div className="row">
        <div className="grow">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder=" buds, charger, slate…" />
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => sort("price")}>Price ↕</button>
        <button type="button" className="btn btn-ghost" onClick={() => sort("rating")}>Rating ↕</button>
      </div>
      <div className="grid">
        <div>
          <label className="label" htmlFor="cat">Category</label>
          <select id="cat" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="min">Min price</label>
          <input id="min" className="input" inputMode="numeric" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="0" />
        </div>
        <div>
          <label className="label" htmlFor="max">Max price</label>
          <input id="max" className="input" inputMode="numeric" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Any" />
        </div>
      </div>
      <button type="submit" className="btn btn-primary">Apply filters</button>
      <style jsx>{`
        .filters { padding: 1.2rem; margin: 1.2rem 0 1.6rem; }
        .row { display: flex; gap: 0.7rem; align-items: end; }
        .grow { flex: 1; }
        .grid { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 0.8rem; margin: 1rem 0; }
        .btn { width: auto; }
        button[type="submit"] { width: 100%; }
        @media (max-width: 40rem) { .row { flex-direction: column; align-items: stretch; } .grid { grid-template-columns: 1fr; } }
      `}</style>
    </form>
  );
}
