import PrivateRoute from "@/components/PrivateRoute";
import AdminReviews from "@/views/admin/Reviews";

export default function AdminReviewsRoute() {
  return (
    <PrivateRoute allowedRoles={["admin"]}>
      <AdminReviews />
    </PrivateRoute>
  );
}
