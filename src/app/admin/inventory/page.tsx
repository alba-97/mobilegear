import PrivateRoute from "@/components/PrivateRoute";
import Inventory from "@/views/admin/Inventory";

export default function AdminInventoryRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <Inventory />
    </PrivateRoute>
  );
}
