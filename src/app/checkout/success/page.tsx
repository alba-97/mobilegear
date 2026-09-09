import Link from "next/link";

export default function CheckoutSuccessPage({ searchParams }: { searchParams: { order?: string } }) {
  return (
    <div className="container page-pad">
      <div className="panel success-box">
        <p className="badge">Order confirmed</p>
        <h1>Signal received.</h1>
        <p>Order #{searchParams.order ?? "-"} is processing. Track it from your order history. Mock payment reference was issued offline, no card charged.</p>
        <div className="success-row">
          <Link href={`/orders`} className="btn btn-primary">View orders</Link>
          <Link href="/products" className="btn btn-ghost">Keep shopping</Link>
        </div>
      </div>
    </div>
  );
}
