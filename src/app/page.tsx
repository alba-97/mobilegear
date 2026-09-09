import Link from "next/link";
import { listProducts } from "@/lib/products";
import ProductCard from "@/components/ProductCard";
import { formatPrice } from "@/lib/format";

export default function HomePage() {
  const products = listProducts();
  const featured = [...products].sort((a, b) => b.rating - a.rating).slice(0, 3);
  const topValue = products.reduce((best, item) => (item.price < best.price ? item : best), products[0]);

  return (
    <div>
      <section className="hero">
        <div className="container hero-inner">
          <p className="badge">Offline-first · No API keys · Seeded demo data</p>
          <h1>The gear you need. The signal you send.</h1>
          <p className="lede">Phones, tablets, wearables and accessories curated for field work. Filter the catalog, checkout in three steps, track every order.</p>
          <div className="actions">
            <Link href="/products" className="btn btn-primary">Browse catalog</Link>
            <Link href="/register" className="btn btn-ghost">Create account</Link>
          </div>
          <div className="proof">
            <div><strong>{products.length}</strong><span>products seeded</span></div>
            <div><strong>{formatPrice(topValue.price)}</strong><span>best value: {topValue.name}</span></div>
            <div><strong>3-step</strong><span>mock checkout, no Stripe</span></div>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>Featured hardware</h2>
          <Link href="/products?sortBy=rating&sortOrder=desc">Top rated →</Link>
        </div>
        <div className="grid-products">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="container section">
        <h2>Shop by mission</h2>
        <div className="missions">
          <Link href="/products?category=smartphone" className="mission"><strong>Smartphones</strong><span>Rugged flagships + compact 5G</span></Link>
          <Link href="/products?category=tablets" className="mission"><strong>Tablets</strong><span>Sketch, sign, dispatch</span></Link>
          <Link href="/products?category=accessories" className="mission"><strong>Accessories</strong><span>Power, audio, protection</span></Link>
          <Link href="/products?category=wearables" className="mission"><strong>Wearables</strong><span>Track crews and routes</span></Link>
        </div>
      </section>
    </div>
  );
}
