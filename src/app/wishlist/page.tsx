import PrivateRoute from "@/components/PrivateRoute";
import Wishlist from "@/views/Wishlist";

export default function WishlistRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Wishlist />
    </PrivateRoute>
  );
}
