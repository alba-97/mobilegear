"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState, AppDispatch } from "../../store";
import { fetchReports, setPeriod } from "../../store/slices/reportsSlice";
import { reportCsv } from "../../lib/report-csv";
import AdminLayout from "../../components/AdminLayout";
import Spinner from "../../components/Spinner";

function Bars({
  values,
  format,
}: {
  values: Array<{ label: string; value: number }>;
  format: (value: number) => string;
}) {
  const max = Math.max(1, ...values.map((entry) => entry.value));
  return (
    <div className="space-y-2">
      {values.map((entry) => (
        <div key={entry.label} className="flex items-center gap-3">
          <span className="text-[#9B9BAD] font-body text-xs w-24 truncate">{entry.label}</span>
          <div className="flex-1 h-5 bg-[#09090F] rounded-md overflow-hidden">
            <div
              data-test="chart-bar"
              className="h-full bg-gradient-to-r from-[#FF4500] to-[#FF6B47] rounded-md"
              style={{ width: `${Math.round((entry.value / max) * 100)}%` }}
            />
          </div>
          <span className="text-[#F0EEFF] font-body text-xs w-20 text-right">
            {format(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

const Reports: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { report, period, loading, error } = useSelector((state: RootState) => state.reports);

  useEffect(() => {
    dispatch(fetchReports(period));
  }, [dispatch, period]);

  const handleExport = () => {
    if (!report) return;
    const blob = new Blob([reportCsv(report)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mobilegear-report-${period}d.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Spinner />;

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <h1 data-test="reports-heading" className="font-display font-bold text-[#F0EEFF] text-2xl">
          Sales reports
        </h1>
        <div className="flex items-center gap-2">
          <select
            data-test="reports-period"
            value={period}
            onChange={(e) => dispatch(setPeriod(Number(e.target.value)))}
            className="bg-[#13131C] border border-[#252535] text-[#9B9BAD] rounded-lg px-3 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors"
            aria-label="Report period"
          >
            {[7, 30, 90].map((days) => (
              <option key={days} value={days} className="bg-[#13131C]">
                Last {days} days
              </option>
            ))}
          </select>
          <button
            data-test="reports-export"
            type="button"
            onClick={handleExport}
            disabled={!report}
            className="bg-[#C2410C] hover:bg-[#A9350A] disabled:opacity-50 text-white font-body text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <p data-test="reports-error" className="text-center text-[#FF4500] font-body text-sm mb-6">
          {error}
        </p>
      )}

      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Revenue", value: `$${report.revenue.toFixed(2)}`, test: "report-revenue" },
              { label: "Orders", value: String(report.orders), test: "report-orders" },
              {
                label: "Avg. ticket",
                value: `$${report.avgTicket.toFixed(2)}`,
                test: "report-ticket",
              },
              {
                label: "Discounts",
                value: `$${report.discountGiven.toFixed(2)}`,
                test: "report-discounts",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-[#13131C] border border-[#252535] rounded-2xl p-5"
              >
                <p className="text-[#9B9BAD] font-body text-xs uppercase tracking-widest">
                  {stat.label}
                </p>
                <p
                  data-test={stat.test}
                  className="font-display font-bold text-[#F0EEFF] text-2xl mt-1"
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
              <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">Revenue by day</h2>
              {report.byDay.length === 0 ? (
                <p data-test="reports-empty-days" className="text-[#9B9BAD] font-body text-sm">
                  No sales in this period.
                </p>
              ) : (
                <Bars
                  values={report.byDay.map((point) => ({
                    label: point.day.slice(5),
                    value: point.revenue,
                  }))}
                  format={(value) => `$${value.toFixed(0)}`}
                />
              )}
            </section>

            <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
              <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">
                Revenue by category
              </h2>
              {report.byCategory.length === 0 ? (
                <p className="text-[#9B9BAD] font-body text-sm">No sales in this period.</p>
              ) : (
                <Bars
                  values={report.byCategory.map((point) => ({
                    label: point.category,
                    value: point.revenue,
                  }))}
                  format={(value) => `$${value.toFixed(0)}`}
                />
              )}
            </section>

            <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
              <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">Top products</h2>
              {report.topProducts.length === 0 ? (
                <p className="text-[#9B9BAD] font-body text-sm">No sales in this period.</p>
              ) : (
                <div className="space-y-2">
                  {report.topProducts.map((product, index) => (
                    <div
                      key={product.productId}
                      data-test="top-product"
                      className="flex justify-between items-center py-2 border-b border-[#252535] last:border-0"
                    >
                      <span className="text-[#9B9BAD] font-body text-sm">
                        <span className="text-[#FF4500] font-bold mr-2">#{index + 1}</span>
                        {product.name}
                        <span className="text-[#9B9BAD]"> × {product.units}</span>
                      </span>
                      <span className="text-[#F0EEFF] font-body text-sm font-semibold">
                        ${product.revenue.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
              <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">
                Orders by status
              </h2>
              <Bars
                values={report.byStatus.map((point) => ({
                  label: point.status,
                  value: point.count,
                }))}
                format={(value) => String(value)}
              />
            </section>
          </div>
        </>
      )}
    </AdminLayout>
  );
};

export default Reports;
