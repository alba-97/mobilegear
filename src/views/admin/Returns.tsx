"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState, AppDispatch } from "../../store";
import { fetchAllReturns, decideReturn, setReturnFilter } from "../../store/slices/returnsSlice";
import AdminLayout from "../../components/AdminLayout";
import Spinner from "../../components/Spinner";
import { displayVariantLabel } from "../../utils/variantLabel";

const FILTERS = ["", "requested", "approved", "rejected", "refunded"];

const AdminReturns: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, loading, error, filter } = useSelector((state: RootState) => state.returns);

  useEffect(() => {
    dispatch(fetchAllReturns());
  }, [dispatch, filter]);

  const handleDecide = async (id: number, status: string) => {
    if (!window.confirm(`Mark return #${id} as ${status}?`)) return;
    try {
      await dispatch(decideReturn({ id, status })).unwrap();
    } catch {
      return;
    }
  };

  if (loading) return <Spinner />;

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1
          data-test="admin-returns-heading"
          className="font-display font-bold text-[#F0EEFF] text-2xl"
        >
          Returns
        </h1>
        <select
          data-test="admin-returns-filter"
          value={filter}
          onChange={(e) => dispatch(setReturnFilter(e.target.value))}
          className="bg-[#13131C] border border-[#252535] text-[#9B9BAD] rounded-lg px-3 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors"
          aria-label="Filter by status"
        >
          {FILTERS.map((value) => (
            <option key={value} value={value} className="bg-[#13131C]">
              {value === "" ? "All statuses" : value}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p
          data-test="admin-returns-error"
          className="text-center text-[#FF4500] font-body text-sm mb-6"
        >
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p data-test="admin-returns-empty" className="text-center text-[#9B9BAD] font-body py-12">
          No return requests.
        </p>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              data-test="admin-return-card"
              className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p
                    data-test="admin-return-title"
                    className="text-[#F0EEFF] font-body font-semibold text-sm"
                  >
                    Return #{item.id} · Order #{item.orderId} · {item.userEmail}
                  </p>
                  <p className="text-[#9B9BAD] font-body text-xs mt-0.5">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="text-xs font-body font-semibold border rounded-full px-2.5 py-0.5 bg-[#252535] text-[#9B9BAD] border-[#252535]">
                  {item.status}
                </span>
              </div>
              <p className="text-[#9B9BAD] font-body text-sm mb-1">
                {item.items
                  .map((line) => {
                    const variantLabel = displayVariantLabel(line.variantLabel);
                    return `${line.productName}${variantLabel ? ` — ${variantLabel}` : ""} × ${line.quantity}`;
                  })
                  .join(", ")}
              </p>
              <p className="text-[#9B9BAD] font-body text-sm mb-4">“{item.reason}”</p>
              <div className="flex justify-between items-center">
                <span className="text-[#F0EEFF] font-body font-bold">
                  ${item.totalRefund.toFixed(2)}
                </span>
                <div className="flex gap-2">
                  {item.status === "requested" && (
                    <>
                      <button
                        data-test="admin-return-approve"
                        type="button"
                        onClick={() => handleDecide(item.id, "approved")}
                        className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-body text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        data-test="admin-return-reject"
                        type="button"
                        onClick={() => handleDecide(item.id, "rejected")}
                        className="bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#9B9BAD] font-body text-xs px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {item.status === "approved" && (
                    <button
                      data-test="admin-return-refund"
                      type="button"
                      onClick={() => handleDecide(item.id, "refunded")}
                      className="bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 font-body text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Mark refunded
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminReturns;
