import PrivateRoute from "@/components/PrivateRoute";
import CouponsPage from "@/views/admin/CouponsPage";

export default function AdminCouponsRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <CouponsPage />
    </PrivateRoute>
  );
}
