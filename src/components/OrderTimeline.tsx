import React from "react";

export interface TimelineEvent {
  id: number;
  status: string;
  note: string;
  createdAt: string;
}

const dotColor: Record<string, string> = {
  completed: "bg-emerald-400",
  delivered: "bg-emerald-400",
  shipped: "bg-amber-400",
  processing: "bg-sky-400",
  pending: "bg-[#3A3A4A]",
  cancelled: "bg-[#FF4500]",
};

const OrderTimeline: React.FC<{ events: TimelineEvent[]; trackingRef?: string }> = ({
  events,
  trackingRef,
}) => {
  if (events.length === 0) return null;
  return (
    <div data-test="order-timeline" className="mt-5 border-t border-[#252535] pt-4">
      <div className="flex justify-between items-center mb-3">
        <h4 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest">
          Tracking
        </h4>
        {trackingRef && (
          <span data-test="tracking-ref" className="text-[#9B9BAD] font-body text-xs">
            {trackingRef}
          </span>
        )}
      </div>
      <ol className="space-y-0">
        {events.map((event, index) => (
          <li key={event.id} data-test="timeline-event" className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`mt-1.5 h-2.5 w-2.5 rounded-full ${dotColor[event.status] ?? dotColor.pending}`}
              />
              {index < events.length - 1 && <span className="w-px flex-1 bg-[#252535]" />}
            </div>
            <div className="pb-4">
              <p className="text-[#F0EEFF] font-body text-sm font-medium capitalize">
                {event.status}
                {event.note && <span className="text-[#9B9BAD] font-normal"> - {event.note}</span>}
              </p>
              <p className="text-[#9B9BAD] font-body text-xs mt-0.5">
                {new Date(event.createdAt).toLocaleString()}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default OrderTimeline;
