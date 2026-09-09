import { Suspense } from "react";
import PrivateRoute from "@/components/PrivateRoute";
import CheckoutSuccess from "@/views/CheckoutSuccess";

export default function CheckoutSuccessRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Suspense>
        <CheckoutSuccess />
      </Suspense>
    </PrivateRoute>
  );
}
