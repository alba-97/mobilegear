import { Suspense } from "react";
import CheckoutSuccess from "@/views/CheckoutSuccess";

export default function CheckoutSuccessRoute() {
  return (
    <Suspense>
      <CheckoutSuccess />
    </Suspense>
  );
}
