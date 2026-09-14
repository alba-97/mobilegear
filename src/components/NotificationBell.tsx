"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { fetchNotifications, readNotification } from "../store/slices/notificationSlice";

const kindDot: Record<string, string> = {
  order_placed: "bg-sky-400",
  order_shipped: "bg-amber-400",
  order_delivered: "bg-emerald-400",
  order_cancelled: "bg-[#FF4500]",
  stock_low: "bg-[#FF4500]",
  coupon_new: "bg-emerald-400",
};

const NotificationBell: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, unread } = useSelector((state: RootState) => state.notifications);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [open, setOpen] = React.useState(false);

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchNotifications(undefined));
  }, [dispatch, isAuthenticated]);

  if (!isAuthenticated) return null;

  const recent = items.slice(0, 5);

  return (
    <div className="relative" data-test="notification-bell-wrap">
      <button
        data-test="notification-bell"
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        className="relative text-[#7A7A8C] hover:text-[#F0EEFF] transition-colors text-xl"
      >
        🔔
        {unread > 0 && (
          <span
            data-test="notification-badge"
            className="absolute -top-2 -right-2 bg-[#FF4500] text-white rounded-full min-w-4 h-4 px-0.5 flex items-center justify-center text-[10px] font-bold font-body"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          data-test="notification-dropdown"
          className="absolute right-0 mt-3 w-80 bg-[#1E1E2C] border border-[#252535] rounded-xl shadow-xl py-1 z-50 overflow-hidden"
        >
          {recent.length === 0 && (
            <p
              data-test="notification-empty"
              className="px-4 py-4 text-sm text-[#7A7A8C] font-body"
            >
              No notifications yet.
            </p>
          )}
          {recent.map((item) => (
            <Link
              key={item.id}
              data-test="notification-item"
              href={item.link || "/notifications"}
              onClick={() => {
                setOpen(false);
                if (!item.readAt) dispatch(readNotification(item.id));
              }}
              className={`flex gap-3 px-4 py-2.5 hover:bg-[#252535] transition-colors ${item.readAt ? "opacity-60" : ""}`}
            >
              <span
                className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${kindDot[item.kind] ?? "bg-[#3A3A4A]"}`}
              />
              <span>
                <span className="block text-sm text-[#F0EEFF] font-body font-medium line-clamp-1">
                  {item.title}
                </span>
                <span className="block text-xs text-[#7A7A8C] font-body line-clamp-1">
                  {item.body}
                </span>
              </span>
            </Link>
          ))}
          <Link
            data-test="notification-view-all"
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm text-center text-[#FF4500] hover:bg-[#252535] font-body transition-colors border-t border-[#252535]"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
