import { listProducts } from "@/lib/products";
import { applyProductQuery, paginate, parseProductQuery, CATEGORIES } from "@/lib/filters";
import ProductCard from "@/components/ProductCard";
import CatalogFilters from "@/components/CatalogFilters";

interface Props {
  searchParams: Record<string, string | undefined>;
}

export default function ProductsPage({ searchParams }: Props) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const query = parseProductQuery(params);
  const filtered = applyProductQuery(listProducts(), query);
  const { pageItems, totalPages, total } = paginate(filtered, query.page, query.perPage);

  return (
    <div className="container page-pad stack">
      <h1>Catalog</h1>
      <p className="muted">{total} results · page {query.page} of {totalPages}</p>
      <CatalogFilters categories={CATEGORIES} initial={query} />
      {pageItems.length === 0 ? (
        <div className="panel empty-centered">
          <h3>No matches</h3>
          <p>Try a shorter term or clear the price range.</p>
        </div>
      ) : (
        <div className="grid-products">
          {pageItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
