import { Suspense } from "react";
import ProductsPage from "@/views/ProductsPage";

export default function ProductsRoute() {
  return (
    <Suspense>
      <ProductsPage />
    </Suspense>
  );
}
