"use client";

import { useEffect } from "react";
import { useWebSocket } from "../lib/useWebSocket";
import toast from "react-hot-toast";

export default function FollowWSListener() {
  const { lastMessage } = useWebSocket();

  useEffect(() => {
    console.log('[WS] Received message:', lastMessage);
    if (!lastMessage) return;

    if (lastMessage.type === "follow_request") {
      console.log('[WS] Processing follow_request:', lastMessage);
      const name: string = lastMessage.sender_name || "Someone";
      const ts: number | undefined = lastMessage.timestamp;
      const dateObj = ts ? new Date(ts * 1000) : new Date();
      const datePart = dateObj.toLocaleDateString(undefined, {
        year: "numeric",
        month: "numeric",
        day: "numeric",
      });
      const timePart = dateObj.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const formatted = `${datePart} at ${timePart}`;

      toast((t) => (
        <div className="flex items-center gap-3">
          {lastMessage.sender_avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lastMessage.sender_avatar.startsWith("/static/") ? `http://localhost:8080${lastMessage.sender_avatar}` : lastMessage.sender_avatar}
              alt={name}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-semibold">
              {String(name).charAt(0)}
            </div>
          )}
          <div>
            <div className="font-medium text-gray-900">New Follow Request</div>
            <div className="text-sm text-gray-700">{name} wants to follow you</div>
            <div className="text-xs text-gray-500 mt-0.5">{formatted}</div>
          </div>
        </div>
      ), { duration: 5000, id: `follow-${lastMessage.sender_id}-${lastMessage.timestamp}` });
    }
  }, [lastMessage]);

  return null;
}
