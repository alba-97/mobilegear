import PrivateRoute from "@/components/PrivateRoute";
import OrderHistory from "@/views/OrderHistory";

export default function OrdersRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <OrderHistory />
    </PrivateRoute>
  );
}
