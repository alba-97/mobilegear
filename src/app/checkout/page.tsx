import PrivateRoute from "@/components/PrivateRoute";
import Checkout from "@/views/Checkout";

export default function CheckoutRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Checkout />
    </PrivateRoute>
  );
}
