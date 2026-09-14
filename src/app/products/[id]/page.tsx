import ProductDetail from "@/views/ProductDetail";

export default async function ProductDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductDetail productId={id} />;
}
