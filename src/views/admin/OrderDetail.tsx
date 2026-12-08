"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../../store";
import { fetchAllOrders, updateOrderStatus, Order } from "../../store/slices/orderSlice";
import AdminLayout from "../../components/AdminLayout";
import OrderTimeline from "../../components/OrderTimeline";
import Spinner from "../../components/Spinner";
import { displayVariantLabel } from "../../utils/variantLabel";

const STATUSES: Array<Order["status"]> = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const AdminOrderDetail: React.FC<{ orderId: string }> = ({ orderId }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { orders, isLoading, error } = useSelector((state: RootState) => state.orders);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    dispatch(fetchAllOrders());
  }, [dispatch]);

  const order = orders.find((entry) => entry.id === Number(orderId));

  const handleStatusChange = async (status: Order["status"]) => {
    if (!order || status === order.status) return;
    try {
      await dispatch(
        updateOrderStatus({ orderId: order.id, status, note: note.trim() || undefined }),
      ).unwrap();
      setNote("");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      return;
    }
  };

  if (isLoading) return <Spinner />;
  if (error) {
    return (
      <AdminLayout>
        <p data-test="admin-order-error" className="text-center text-[#FF4500] font-body mt-8">
          {error}
        </p>
      </AdminLayout>
    );
  }
  if (!order) {
    return (
      <AdminLayout>
        <p data-test="admin-order-missing" className="text-center text-[#9B9BAD] font-body mt-8">
          Order not found.
        </p>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Link
        href="/admin/orders"
        data-test="back-to-admin-orders"
        className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm transition-colors"
      >
        ← All orders
      </Link>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mt-4 mb-6">
        <div className="min-w-0">
          <h1
            data-test="admin-order-heading"
            className="font-display font-bold text-[#F0EEFF] text-2xl"
          >
            Order #{order.id}
          </h1>
          <p className="text-[#9B9BAD] font-body text-sm mt-1 break-words">
            {order.userId ? (
              `Customer #${order.userId}`
            ) : (
              <>
                <span data-test="guest-badge">Guest</span> ·{" "}
                <span data-test="guest-email" className="break-all">
                  {order.guestEmail}
                </span>
              </>
            )}{" "}
            · {new Date(order.createdAt).toLocaleString()}
          </p>
        </div>
        <select
          data-test="admin-order-status"
          value={order.status}
          onChange={(e) => handleStatusChange(e.target.value as Order["status"])}
          className="bg-[#13131C] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors"
          aria-label="Order status"
        >
          {STATUSES.map((status) => (
            <option key={status} value={status} className="bg-[#13131C]">
              {status}
            </option>
          ))}
        </select>
      </div>

      {saved && (
        <p data-test="admin-order-saved" className="mb-4 text-sm text-[#3DDC97] font-body">
          Status updated.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
          <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
            Items
          </h2>
          <div className="space-y-2">
            {order.items.map((item, index) => {
              const variantLabel = displayVariantLabel(
                item.variantLabel,
                item.product?.variants?.length,
              );
              return (
                <div
                  key={index}
                  data-test="admin-order-item"
                  className="flex justify-between text-sm"
                >
                  <span className="text-[#9B9BAD] font-body">
                    {item.product?.name || `Product #${item.productId}`}
                    {variantLabel ? (
                      <span data-test="admin-order-item-variant" className="text-[#9B9BAD]">
                        {" "}
                        — {variantLabel}
                      </span>
                    ) : null}{" "}
                    <span className="text-[#9B9BAD]">× {item.quantity}</span>
                  </span>
                  <span className="text-[#F0EEFF] font-body">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
          {order.couponCode && (
            <p className="text-[#3DDC97] font-body text-sm mt-3">
              Coupon {order.couponCode} (−${(order.discount ?? 0).toFixed(2)})
            </p>
          )}
          <div className="flex justify-between mt-3 pt-3 border-t border-[#252535]">
            <span className="text-[#9B9BAD] font-body text-sm">Total</span>
            <span
              data-test="admin-order-total"
              className="font-display font-bold text-[#FF4500] text-lg"
            >
              ${order.total.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
            <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
              Shipping
            </h2>
            <div className="text-[#9B9BAD] font-body text-sm space-y-0.5">
              <p>{order.shippingAddress?.street}</p>
              <p>
                {order.shippingAddress?.city}, {order.shippingAddress?.state}{" "}
                {order.shippingAddress?.zipCode}
              </p>
              <p>{order.shippingAddress?.country}</p>
            </div>
            {order.trackingRef && (
              <p data-test="admin-tracking-ref" className="text-[#9B9BAD] font-body text-xs mt-3">
                Tracking: {order.trackingRef}
              </p>
            )}
          </div>

          <div className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
            <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
              Status note
            </h2>
            <input
              data-test="admin-order-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note attached to the next status change"
              className="w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]"
            />
          </div>
        </div>
      </div>

      <div className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
        <OrderTimeline events={order.events ?? []} trackingRef={order.trackingRef} />
      </div>
    </AdminLayout>
  );
};

export default AdminOrderDetail;
