import PrivateRoute from "@/components/PrivateRoute";
import ProductsPage from "@/views/admin/ProductsPage";

export default function AdminProductsRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <ProductsPage />
    </PrivateRoute>
  );
}
