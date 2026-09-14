import PrivateRoute from "@/components/PrivateRoute";
import Reports from "@/views/admin/Reports";

export default function AdminReportsRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <Reports />
    </PrivateRoute>
  );
}
