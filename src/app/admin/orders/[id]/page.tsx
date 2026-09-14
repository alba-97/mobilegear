import PrivateRoute from "@/components/PrivateRoute";
import AdminOrderDetail from "@/views/admin/OrderDetail";

export default async function AdminOrderDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <AdminOrderDetail orderId={id} />
    </PrivateRoute>
  );
}
