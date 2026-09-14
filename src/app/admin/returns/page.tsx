import PrivateRoute from "@/components/PrivateRoute";
import AdminReturns from "@/views/admin/Returns";

export default function AdminReturnsRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <AdminReturns />
    </PrivateRoute>
  );
}
