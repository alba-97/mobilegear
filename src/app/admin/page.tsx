import PrivateRoute from "@/components/PrivateRoute";
import AdminDashboard from "@/views/AdminDashboard";

export default function AdminRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <AdminDashboard />
    </PrivateRoute>
  );
}
