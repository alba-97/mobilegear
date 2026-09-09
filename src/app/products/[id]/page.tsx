import ProductDetail from "@/views/ProductDetail";

export default function ProductDetailRoute({ params }: { params: { id: string } }) {
  return <ProductDetail productId={params.id} />;
}
