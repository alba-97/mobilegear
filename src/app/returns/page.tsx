import PrivateRoute from "@/components/PrivateRoute";
import Returns from "@/views/Returns";

export default function ReturnsRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Returns />
    </PrivateRoute>
  );
}
