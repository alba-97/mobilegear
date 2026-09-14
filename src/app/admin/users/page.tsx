import PrivateRoute from "@/components/PrivateRoute";
import Users from "@/views/admin/Users";

export default function AdminUsersRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <Users />
    </PrivateRoute>
  );
}
