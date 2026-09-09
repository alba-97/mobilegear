import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { dashboardStats, listAllOrders } from "@/lib/users-orders";
import { redirect } from "next/navigation";
import { formatPrice, formatDate } from "@/lib/format";

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");
  const stats = dashboardStats();
  const recent = listAllOrders().slice(0, 5);
  const cards = [
    { label: "Revenue (excl. cancelled)", value: formatPrice(stats.revenue), href: "/admin/orders" },
    { label: "Orders", value: String(stats.orders), href: "/admin/orders" },
    { label: "Products", value: String(stats.products), href: "/admin/products" },
    { label: "Low stock ≤5", value: String(stats.lowStock), href: "/admin/products" }
  ];

  return (
    <div className="container page-pad stack">
      <h1>Command deck</h1>
      <p className="muted">Ops overview for {user.firstName}. Deterministic seed, same numbers every boot.</p>
      <div className="admin-cards">
        {cards.map((card) => (
          <Link key={card.label} href={card.href} className="panel admin-card">
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </Link>
        ))}
      </div>
      <div className="panel admin-box">
        <div className="admin-head"><h2>Latest orders</h2><Link href="/admin/orders">Manage →</Link></div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Date</th></tr></thead>
            <tbody>
              {recent.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.userEmail}</td>
                  <td>{order.status}</td>
                  <td>{formatPrice(order.total)}</td>
                  <td>{formatDate(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
