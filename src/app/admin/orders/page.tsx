import PrivateRoute from "@/components/PrivateRoute";
import OrdersPage from "@/views/admin/OrdersPage";

export default function AdminOrdersRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <OrdersPage />
    </PrivateRoute>
  );
}
