"use client";

import { useEffect } from "react";
import { useWebSocket } from "../lib/useWebSocket";
import toast from "react-hot-toast";
import { getActiveChat } from "./lib/chatActivity";

export default function FollowWSListener() {
  const { lastMessage } = useWebSocket();

  useEffect(() => {
    console.log('[WS] Received message:', lastMessage);
    if (!lastMessage) return;
    
    // Debug log for ALL message types
    console.log('[DEBUG] Message type:', lastMessage.type);
    console.log('[DEBUG] Full message object:', JSON.stringify(lastMessage, null, 2));
    
    // Debug log for message notifications
    if (lastMessage.type === "private_message") {
      console.log('[DEBUG] Private message - sender_name:', lastMessage.sender_name);
      console.log('[DEBUG] Private message - sender_avatar:', lastMessage.sender_avatar);
    }
    
    // Debug log for group message notifications  
    if (lastMessage.type === "group_message") {
      console.log('[DEBUG] Group message - sender_name:', lastMessage.sender_name);
      console.log('[DEBUG] Group message - group_name:', lastMessage.group_name);
      console.log('[DEBUG] Group message - group_avatar:', lastMessage.group_avatar);
    }

    // Helper: determine display content for media
    const getDisplayContent = (content: any) => {
      const c = typeof content === 'string' ? content : '';
      // crude detection for image/gif URLs or paths
      const lower = c.toLowerCase();
      const isUrlLike = lower.startsWith('http') || lower.startsWith('/static/') || lower.startsWith('/uploads/') || lower.includes('/static/');
      const isGif = isUrlLike && (lower.endsWith('.gif') || lower.includes('.gif?'));
      const isImage = isUrlLike && (/(\.png|\.jpg|\.jpeg|\.webp|\.bmp)(\?|$)/i).test(lower);
      if (isGif) return 'sent GIF';
      if (isImage) return 'sent image';
      return c;
    };

    // Handle private message notifications globally (suppress if corresponding chat is open)
    if (lastMessage.type === "private_message") {
      const active = getActiveChat();
      if (
        active &&
        active.type === 'private' &&
        (
          (typeof lastMessage.sender_id === 'string' && lastMessage.sender_id === active.userId) ||
          (typeof lastMessage.recipient_id === 'string' && lastMessage.recipient_id === active.userId)
        )
      ) {
        // Suppress toast because user is already viewing this private chat
        return;
      }
      if (!lastMessage.sender_name) {
        console.warn('[WARN] private_message without sender_name. Full payload:', lastMessage);
      }
      const senderName = lastMessage.sender_name || "Someone";
      const senderAvatar = lastMessage.sender_avatar;
      
      const displayContent = getDisplayContent(lastMessage.content);
      const preview = typeof displayContent === 'string' && displayContent !== lastMessage.content
        ? displayContent
        : (lastMessage.content.length > 50 ? lastMessage.content.substring(0, 50) + '...' : lastMessage.content);

      toast((t) => (
        <div className="flex items-center gap-3">
          {senderAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={senderAvatar.startsWith("/static/") ? `http://localhost:8080${senderAvatar}` : senderAvatar}
              alt={senderName}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-semibold">
              {String(senderName).charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-medium text-gray-900">New Message</div>
            <div className="text-sm text-gray-700">{senderName}: {preview}</div>
          </div>
        </div>
      ), { duration: 4000, id: `message-${lastMessage.sender_id}-${lastMessage.timestamp}` });
    }

    // Handle group message notifications globally (suppress if group chat is open)
    if (lastMessage.type === "group_message") {
      const active = getActiveChat();
      if (
        active &&
        active.type === 'group' &&
        typeof lastMessage.group_id === 'string' &&
        lastMessage.group_id === active.groupId
      ) {
        // Suppress toast because user is already viewing this group chat
        return;
      }
      const senderName = lastMessage.sender_name || "Someone";
      const groupName = lastMessage.group_name || "Group";
      const groupAvatar = lastMessage.group_avatar;
      
      const displayContent = getDisplayContent(lastMessage.content);
      const preview = typeof displayContent === 'string' && displayContent !== lastMessage.content
        ? displayContent
        : (lastMessage.content.length > 40 ? lastMessage.content.substring(0, 40) + '...' : lastMessage.content);

      toast((t) => (
        <div className="flex items-center gap-3">
          {groupAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={groupAvatar.startsWith("/static/") ? `http://localhost:8080${groupAvatar}` : groupAvatar}
              alt={groupName}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-green-600 text-white flex items-center justify-center text-sm font-semibold">
              {String(groupName).charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-medium text-gray-900">New Group Message</div>
            <div className="text-sm text-gray-700">{senderName} in {groupName}: {preview}</div>
          </div>
        </div>
      ), { duration: 4000, id: `group-message-${lastMessage.group_id}-${lastMessage.timestamp}` });
    }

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
