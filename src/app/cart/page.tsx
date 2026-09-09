import PrivateRoute from "@/components/PrivateRoute";
import Cart from "@/views/Cart";

export default function CartRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Cart />
    </PrivateRoute>
  );
}
