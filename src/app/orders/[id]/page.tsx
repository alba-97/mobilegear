import PrivateRoute from "@/components/PrivateRoute";
import OrderDetail from "@/views/OrderDetail";

export default async function OrderDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <OrderDetail orderId={id} />
    </PrivateRoute>
  );
}
