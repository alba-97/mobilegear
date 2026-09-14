"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState, AppDispatch } from "../../store";
import {
  fetchCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from "../../store/slices/couponSlice";
import { CouponKind } from "../../interfaces/coupon";
import AdminLayout from "../../components/AdminLayout";

const inputClass =
  "w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]";
const labelClass =
  "block text-xs font-body font-medium text-[#7A7A8C] uppercase tracking-wider mb-1.5";

const emptyForm = {
  code: "",
  kind: "percent" as CouponKind,
  value: 10,
  minTotal: 0,
  startsAt: "2026-01-01",
  endsAt: "2027-01-01",
  maxUses: 0,
  active: true,
};

const CouponsPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { coupons, error } = useSelector((state: RootState) => state.coupons);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    dispatch(fetchCoupons());
  }, [dispatch]);

  const set = (key: keyof typeof emptyForm, value: string | number | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dispatch(
        createCoupon({
          ...form,
          value: Number(form.value),
          minTotal: Number(form.minTotal),
          maxUses: Number(form.maxUses),
        }),
      ).unwrap();
      setForm(emptyForm);
    } catch {
      return;
    }
  };

  const handleToggle = (id: number, active: boolean) => {
    dispatch(updateCoupon({ id, active: !active }));
  };

  const handleDelete = (id: number) => {
    if (window.confirm("Delete this coupon?")) dispatch(deleteCoupon(id));
  };

  return (
    <AdminLayout>
      <h1
        data-test="coupons-heading"
        className="font-display font-bold text-[#F0EEFF] text-2xl mb-8"
      >
        Coupons
      </h1>

      {error && (
        <p data-test="coupons-error" className="text-center text-[#FF4500] font-body text-sm mb-6">
          {error}
        </p>
      )}

      <form
        data-test="add-coupon-form"
        onSubmit={handleSubmit}
        className="mb-8 bg-[#13131C] border border-[#252535] rounded-2xl p-6"
      >
        <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-5">New coupon</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className={labelClass} htmlFor="coupon-code">
              Code
            </label>
            <input
              data-test="coupon-code"
              id="coupon-code"
              type="text"
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              className={inputClass + " uppercase"}
              placeholder="WELCOME10"
              required
              minLength={3}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="coupon-kind">
              Kind
            </label>
            <select
              data-test="coupon-kind"
              id="coupon-kind"
              value={form.kind}
              onChange={(e) => set("kind", e.target.value as CouponKind)}
              className={inputClass + " appearance-none"}
            >
              <option value="percent" className="bg-[#13131C]">
                Percent %
              </option>
              <option value="fixed" className="bg-[#13131C]">
                Fixed $
              </option>
              <option value="freeship" className="bg-[#13131C]">
                Free shipping
              </option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="coupon-value">
              Value
            </label>
            <input
              data-test="coupon-value"
              id="coupon-value"
              type="number"
              step="0.01"
              min="0.01"
              value={form.value || ""}
              onChange={(e) => set("value", Number(e.target.value))}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="coupon-min">
              Min. total
            </label>
            <input
              data-test="coupon-min"
              id="coupon-min"
              type="number"
              step="0.01"
              min="0"
              value={form.minTotal || ""}
              onChange={(e) => set("minTotal", Number(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="coupon-starts">
              Starts
            </label>
            <input
              data-test="coupon-starts"
              id="coupon-starts"
              type="date"
              value={form.startsAt}
              onChange={(e) => set("startsAt", e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="coupon-ends">
              Ends
            </label>
            <input
              data-test="coupon-ends"
              id="coupon-ends"
              type="date"
              value={form.endsAt}
              onChange={(e) => set("endsAt", e.target.value)}
              className={inputClass}
              required
            />
          </div>
        </div>
        <button
          data-test="coupon-create"
          type="submit"
          className="bg-[#FF4500] hover:bg-[#FF6B47] text-white font-display font-bold text-sm tracking-widest uppercase px-6 py-3 rounded-lg transition-colors"
        >
          Create coupon
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#252535]">
        <table data-test="coupon-table" className="min-w-full">
          <thead>
            <tr className="bg-[#1E1E2C] border-b border-[#252535]">
              {["Code", "Kind", "Value", "Min", "Uses", "Active", ""].map((head) => (
                <th
                  key={head}
                  className="py-3 px-4 text-left font-body text-xs text-[#7A7A8C] uppercase tracking-wider"
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-[#13131C] divide-y divide-[#252535]">
            {coupons.map((coupon) => (
              <tr
                key={coupon.id}
                data-test="coupon-row"
                className="hover:bg-[#1E1E2C] transition-colors"
              >
                <td
                  data-test="coupon-row-code"
                  className="py-3 px-4 font-body text-sm text-[#F0EEFF] font-semibold"
                >
                  {coupon.code}
                </td>
                <td className="py-3 px-4 font-body text-sm text-[#9B9BAD]">{coupon.kind}</td>
                <td className="py-3 px-4 font-body text-sm text-[#9B9BAD]">
                  {coupon.kind === "percent"
                    ? `${coupon.value}%`
                    : coupon.kind === "fixed"
                      ? `$${coupon.value.toFixed(2)}`
                      : "-"}
                </td>
                <td className="py-3 px-4 font-body text-sm text-[#9B9BAD]">
                  ${coupon.minTotal.toFixed(2)}
                </td>
                <td className="py-3 px-4 font-body text-sm text-[#9B9BAD]">
                  {coupon.uses}
                  {coupon.maxUses > 0 ? ` / ${coupon.maxUses}` : ""}
                </td>
                <td className="py-3 px-4">
                  <button
                    data-test="coupon-toggle"
                    type="button"
                    onClick={() => handleToggle(coupon.id, coupon.active)}
                    className={`text-xs font-body font-semibold border rounded-full px-2.5 py-0.5 transition-colors ${
                      coupon.active
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-[#252535] text-[#9B9BAD] border-[#252535]"
                    }`}
                  >
                    {coupon.active ? "Active" : "Off"}
                  </button>
                </td>
                <td className="py-3 px-4">
                  <button
                    data-test="coupon-delete"
                    type="button"
                    onClick={() => handleDelete(coupon.id)}
                    className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
};

export default CouponsPage;
