import { notFound } from "next/navigation";
import { getProduct, relatedProducts } from "@/lib/products";
import { listReviews } from "@/lib/reviews";
import { formatPrice, formatDate } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import BuyBox from "@/components/BuyBox";
import ReviewList from "@/components/ReviewList";
import ReviewForm from "@/components/ReviewForm";

export default function ProductDetailPage({ params }: { params: { id: string } }) {
  const product = getProduct(Number(params.id));
  if (!product) notFound();
  const related = relatedProducts(product);
  const reviews = listReviews(product.id);

  return (
    <div className="container page-pad stack">
      <div className="detail-hero panel">
        <div className="detail-art"><span>{product.name.charAt(0)}</span></div>
        <div>
          <p className="detail-brand">{product.brand} · {product.category}</p>
          <h1>{product.name}</h1>
          <p className="detail-rating">★ {product.rating.toFixed(1)} · {reviews.length} reviews · {product.stock} in stock</p>
          <p className="detail-desc">{product.description}</p>
          <p className="detail-price">{formatPrice(product.price)}</p>
          <BuyBox product={product} />
        </div>
      </div>

      <div className="detail-cols">
        <section className="panel detail-section">
          <h2>Reviews</h2>
          <ReviewList reviews={reviews} />
          <ReviewForm productId={product.id} />
        </section>
        <aside className="panel detail-section">
          <h2>Details</h2>
          <dl>
            <div><dt>Brand</dt><dd>{product.brand}</dd></div>
            <div><dt>Category</dt><dd>{product.category}</dd></div>
            <div><dt>Added</dt><dd>{formatDate(product.createdAt)}</dd></div>
            <div><dt>SKU</dt><dd>MG-{String(product.id).padStart(4, "0")}</dd></div>
          </dl>
        </aside>
      </div>

      <section>
        <h2>Pairs well with</h2>
        <div className="grid-products">
          {related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
