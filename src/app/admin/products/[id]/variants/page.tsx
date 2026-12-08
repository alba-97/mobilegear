import PrivateRoute from "@/components/PrivateRoute";
import ProductVariants from "@/views/admin/ProductVariants";

export default async function ProductVariantsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <ProductVariants productId={id} />
    </PrivateRoute>
  );
}
