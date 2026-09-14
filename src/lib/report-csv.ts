import type { SalesReport } from "./reports";

export function reportCsv(report: SalesReport): string {
  const lines = ["section,key,revenue,units_or_count"];
  for (const point of report.byDay) {
    lines.push(`day,${point.day},${point.revenue},${point.orders}`);
  }
  for (const point of report.byCategory) {
    lines.push(`category,${point.category},${point.revenue},${point.units}`);
  }
  for (const product of report.topProducts) {
    const name = `"${product.name.replace(/"/g, '""')}"`;
    lines.push(`top,${name},${product.revenue},${product.units}`);
  }
  for (const point of report.byStatus) {
    lines.push(`status,${point.status},,${point.count}`);
  }
  return lines.join("\n");
}
