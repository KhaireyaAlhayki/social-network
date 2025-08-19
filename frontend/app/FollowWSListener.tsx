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

    // Group join/invite realtime notifications
    if (lastMessage.type === 'join_request') {
      // Shown to group creator when someone requests to join their group
      const requester = lastMessage.data?.requester || 'Someone';
      const groupName = lastMessage.data?.group_name || 'your group';
      const groupId = lastMessage.data?.group_id;
      toast((t) => (
        <div>
          <div className="font-medium text-gray-900">Join Request</div>
          <div className="text-sm text-gray-700">{requester} requested to join {groupName}</div>
        </div>
      ), { duration: 4000, id: `join-request-${groupId}-${lastMessage.timestamp}` });

      // Also inform dashboard to add a notification item
      const event = new CustomEvent('newNotification', {
        detail: {
          type: 'join_request',
          requester,
          group_name: groupName,
          sender_name: requester,
          data: lastMessage.data,
          group_id: groupId,
        }
      });
      window.dispatchEvent(event);
    }

    if (lastMessage.type === 'group_invitation' || lastMessage.type === 'group_invite') {
      // Shown to invitee when creator invites them
      const inviter = lastMessage.data?.inviter || lastMessage.sender_name || 'Someone';
      const groupName = lastMessage.data?.group_name || 'a group';
      const groupId = lastMessage.data?.group_id;
      toast((t) => (
        <div>
          <div className="font-medium text-gray-900">Group Invitation</div>
          <div className="text-sm text-gray-700">{inviter} invited you to join {groupName}</div>
        </div>
      ), { duration: 4000, id: `group-invite-${groupId}-${lastMessage.timestamp}` });

      const event = new CustomEvent('newNotification', {
        detail: {
          type: 'group_invitation',
          inviter,
          group_name: groupName,
          data: lastMessage.data,
          group_id: groupId,
        }
      });
      window.dispatchEvent(event);
    }

    if (lastMessage.type === 'join_request_accepted') {
      // Shown to requester when creator accepts their join request
      const message = lastMessage.data?.message || 'Your request was accepted';
      const groupId = lastMessage.data?.group_id;
      toast.success(message, { duration: 4000, id: `join-accepted-${groupId}-${lastMessage.timestamp}` });

      const event = new CustomEvent('newNotification', {
        detail: {
          type: 'group_join_request',
          data: lastMessage.data,
          message,
          group_id: groupId,
        }
      });
      window.dispatchEvent(event);
    }

    if (lastMessage.type === 'join_request_rejected') {
      // Shown to requester when creator rejects their join request
      const message = lastMessage.data?.message || 'Your request was rejected';
      const groupId = lastMessage.data?.group_id;
      toast.error(message, { duration: 4000, id: `join-rejected-${groupId}-${lastMessage.timestamp}` });

      const event = new CustomEvent('newNotification', {
        detail: {
          type: 'group_join_request',
          data: lastMessage.data,
          message,
          group_id: groupId,
        }
      });
      window.dispatchEvent(event);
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
      
      // Dispatch a custom event to notify the dashboard about the new follow request
      const event = new CustomEvent('newNotification', {
        detail: { 
          type: 'follow_request', 
          sender_id: lastMessage.sender_id,
          sender_name: lastMessage.sender_name,
          sender_avatar: lastMessage.sender_avatar
        }
      });
      window.dispatchEvent(event);

      // Show toast notification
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
          </div>
        </div>
      ), { duration: 4000, id: `follow-${lastMessage.sender_id}` });
    }

    if (lastMessage.type === "new_follower") {
      console.log('[WS] Processing new_follower:', lastMessage);
      const name: string = lastMessage.sender_name || "Someone";

      // Dispatch a custom event to notify the dashboard about the new follower
      const event = new CustomEvent('newNotification', {
        detail: {
          type: 'new_follower',
          sender_id: lastMessage.sender_id,
          sender_name: lastMessage.sender_name,
          sender_avatar: lastMessage.sender_avatar
        }
      });
      window.dispatchEvent(event);

      // Show toast notification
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
            <div className="font-medium text-gray-900">New Follower</div>
            <div className="text-sm text-gray-700">{name} followed you</div>
          </div>
        </div>
      ), { duration: 4000, id: `new-follower-${lastMessage.sender_id}` });
    }

    // Handle notification removal (e.g., unfollow or cancel follow request)
    if (lastMessage.type === "notification_remove") {
      const data: any = (lastMessage as any).data || {};
      const nType: string = (lastMessage as any).notification_type || data.notification_type;
      const senderId: string = (lastMessage as any).sender_id || data.sender_id || lastMessage.sender_id;
      if (nType && senderId) {
        const ev = new CustomEvent('removeNotification', {
          detail: {
            type: nType,
            sender_id: senderId
          }
        });
        window.dispatchEvent(ev);
      }
    }
  }, [lastMessage]);

  return null;
}
