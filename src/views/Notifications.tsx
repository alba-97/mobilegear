"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import {
  fetchNotifications,
  readNotification,
  readAllNotifications,
} from "../store/slices/notificationSlice";
import Spinner from "../components/Spinner";

const Notifications: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, unread, loading, error } = useSelector((state: RootState) => state.notifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  useEffect(() => {
    dispatch(fetchNotifications(undefined));
  }, [dispatch]);

  const visible = filter === "unread" ? items.filter((item) => !item.readAt) : items;

  if (loading) return <Spinner />;

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-10 max-w-3xl">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-8">
          <h1
            data-test="notifications-heading"
            className="font-display font-bold text-[#F0EEFF] text-3xl"
          >
            Notifications {unread > 0 && <span data-test="notifications-unread">({unread})</span>}
          </h1>
          <div className="flex items-center gap-2">
            <button
              data-test="notifications-filter"
              type="button"
              onClick={() => setFilter(filter === "all" ? "unread" : "all")}
              className="bg-[#1E1E2C] border border-[#252535] text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-xs px-3 py-2 rounded-lg transition-colors"
            >
              {filter === "all" ? "Show unread" : "Show all"}
            </button>
            {unread > 0 && (
              <button
                data-test="notifications-read-all"
                type="button"
                onClick={() => dispatch(readAllNotifications())}
                className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-body text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>
        </div>

        {error && (
          <p
            data-test="notifications-error"
            className="text-center text-[#FF4500] font-body text-sm mb-6"
          >
            {error}
          </p>
        )}

        {visible.length === 0 ? (
          <p data-test="notifications-empty" className="text-center text-[#9B9BAD] font-body py-16">
            {filter === "unread" ? "No unread notifications." : "No notifications yet."}
          </p>
        ) : (
          <div className="space-y-3">
            {visible.map((item) => (
              <div
                key={item.id}
                data-test="notification-card"
                className={`bg-[#13131C] border rounded-2xl p-5 flex gap-4 ${item.readAt ? "border-[#252535]" : "border-[#FF4500]/40"}`}
              >
                <div className="flex-1">
                  <p
                    className={`font-body font-semibold ${item.readAt ? "text-[#9B9BAD]" : "text-[#F0EEFF]"}`}
                  >
                    {item.title}
                  </p>
                  {item.body && (
                    <p className="text-[#9B9BAD] font-body text-sm mt-1">{item.body}</p>
                  )}
                  <p className="text-[#9B9BAD] font-body text-xs mt-2">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col gap-2 items-end">
                  {item.link && (
                    <Link
                      data-test="notification-open"
                      href={item.link}
                      onClick={() => {
                        if (!item.readAt) dispatch(readNotification(item.id));
                      }}
                      className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
                    >
                      Open
                    </Link>
                  )}
                  {!item.readAt && (
                    <button
                      data-test="notification-mark-read"
                      type="button"
                      onClick={() => dispatch(readNotification(item.id))}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-xs px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
