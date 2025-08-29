"use client";

import { useEffect, useCallback } from "react";
import { useWebSocket } from "../lib/useWebSocket";
import toast from "react-hot-toast";
import { getActiveChat } from "./lib/chatActivity";

// Debounce function to prevent rapid-fire notifications
const debounce = (func: Function, delay: number) => {
  let timeoutId: NodeJS.Timeout;
  return (...args: any[]) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

type Message = {
  type: string;
  data?: any;
  sender_id?: string;
  group_id?: string;
  requester?: string;
  group_name?: string;
  group_avatar?: string;
  timestamp?: number;
  content?: string;
  sender_name?: string;
  sender_avatar?: string;
  recipient_id?: string;
};

// Determine a safe preview without exposing internal paths
const getSafePreview = (content: any): string => {
  if (!content) return '';
  if (typeof content === 'object') {
    // possible structured payloads
    if (content.type === 'gif') return 'sent GIF';
    if (content.type === 'image') return 'sent image';
    return getDisplayContent(content);
  }
  const c = String(content);
  const lower = c.toLowerCase();
  const looksLikePath = lower.startsWith('/static/') || lower.startsWith('http://') || lower.startsWith('https://');
  const ext = lower.split('?')[0].split('#')[0].split('.').pop() || '';
  const imageExts = ['png','jpg','jpeg','gif','webp','bmp','svg','heic','heif'];
  if (looksLikePath && imageExts.includes(ext)) {
    return ext === 'gif' ? 'sent GIF' : 'sent image';
  }
  // Fallback to trimmed text preview
  return c.length > 40 ? `${c.substring(0, 40)}...` : c;
};

const showMessageNotification = (message: Message) => {
  if (!message.sender_id || !message.content) return;
  
  const senderName = message.sender_name || 'Someone';
  const preview = getSafePreview(message.content);

  toast(
    <div className="flex items-center gap-3">
      {message.sender_avatar ? (
        <img
          src={message.sender_avatar.startsWith("/static/") 
            ? `http://localhost:8080${message.sender_avatar}` 
            : message.sender_avatar}
          alt={senderName}
          className="h-8 w-8 rounded-full object-cover"
        />
      ) : (
        <div className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-semibold">
          {senderName.charAt(0).toUpperCase()}
        </div>
      )}
      <div>
        <div className="font-medium text-gray-900">New Message</div>
        <div className="text-sm text-gray-700">{senderName}: {preview}</div>
      </div>
    </div>,
    { duration: 4000, id: `message-${message.sender_id}-${Date.now()}` }
  );
};

export default function FollowWSListener() {
  const { lastMessage, isConnected } = useWebSocket();

  const handleMessage = useCallback((message: Message) => {
    console.log('[WS] Received message:', message);
    
    if (!message || !message.type) {
      console.log('[WS] Invalid message format');
      return;
    }
    
    // Skip if this is our own message (check if sender_id matches current user)
    if (message.sender_id && message.sender_id === message.recipient_id) {
      console.log('[WS] Skipping own message');
      return;
    }
    
    const activeChat = getActiveChat();
    const isActiveChat = activeChat && (
      (activeChat.type === 'private' && 
       message.type === 'private_message' && 
       message.sender_id === activeChat.userId) ||
      (activeChat.type === 'group' && 
       message.type === 'group_message' && 
       message.group_id === activeChat.groupId)
    );

    // For private messages, we want to process them even if the chat is active
    // to ensure unread counts are updated correctly
    if (isActiveChat && message.type !== 'private_message') {
      console.log('[WS] Skipping notification for active chat');
      return;
    }

    switch (message.type) {
      case 'private_message':
        console.log('[WS] Processing private message from:', message.sender_id);
        // Dispatch a custom event that the chat state can listen to
        const messageEvent = new CustomEvent('privateMessageReceived', { 
          detail: message 
        });
        window.dispatchEvent(messageEvent);
        
        // Only show notification if the chat is not active
        if (!isActiveChat) {
          showMessageNotification(message);
        } else {
          console.log('[WS] Private message in active chat, skipping notification');
        }
        break;
        
      case 'group_message':
        showGroupMessageNotification(message);
        break;
        
      case 'follow_request':
        // Duplicate prevention: follow_request toasts and list updates are handled in
        // useNotifications (via lastMessage and custom events). Skip here to avoid double toasts.
        break;
        
      case 'join_request':
        showJoinRequestNotification(message);
        break;
        
      case 'status_update':
        // Status updates are handled by the WebSocket provider
        break;
        
      default:
        console.log('[WS] Unhandled message type:', message.type);
    }
  }, []);
  
  // Handle incoming messages
  useEffect(() => {
    if (lastMessage) {
      console.log('[WS] Processing new message');
      handleMessage(lastMessage);
    }
  }, [lastMessage, handleMessage]);
  
  // Log connection status changes
  useEffect(() => {
    console.log(`[WS] Connection status: ${isConnected ? 'Connected' : 'Disconnected'}`);
  }, [isConnected]);

    // This is a listener component that doesn't render anything
  return null;
}

// Show notification for group messages
const showGroupMessageNotification = (message: Message) => {
  if (!message.group_id || !message.content) return;
  
  const senderName = message.sender_name || 'Someone';
  const groupName = message.group_name || 'Group';
  const preview = getSafePreview(message.content);

  toast(
    <div className="flex items-center gap-3">
      {message.group_avatar ? (
        <img
          src={message.group_avatar.startsWith("/static/") 
            ? `http://localhost:8080${message.group_avatar}` 
            : message.group_avatar}
          alt={groupName}
          className="h-8 w-8 rounded-full object-cover"
        />
      ) : (
        <div className="h-8 w-8 rounded-full bg-green-600 text-white flex items-center justify-center text-sm font-semibold">
          {groupName.charAt(0).toUpperCase()}
        </div>
      )}
      <div>
        <div className="font-medium text-gray-900">New Group Message</div>
        <div className="text-sm text-gray-700">{senderName} in {groupName}: {preview}</div>
      </div>
    </div>,
    { duration: 4000, id: `group-${message.group_id}-${Date.now()}` }
  );
};

// Show notification for follow requests
const showFollowRequestNotification = (message: Message) => {
  if (!message.sender_id) return;
  
  const senderName = message.sender_name || 'Someone';
  
  toast(
    <div className="flex items-center gap-3">
      {message.sender_avatar ? (
        <img
          src={message.sender_avatar.startsWith("/static/") 
            ? `http://localhost:8080${message.sender_avatar}` 
            : message.sender_avatar}
          alt={senderName}
          className="h-8 w-8 rounded-full object-cover"
        />
      ) : (
        <div className="h-8 w-8 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm font-semibold">
          {senderName.charAt(0).toUpperCase()}
        </div>
      )}
      <div>
        <div className="font-medium text-gray-900">New Follow Request</div>
        <div className="text-sm text-gray-700">{senderName} wants to follow you</div>
      </div>
    </div>,
    { 
      duration: 4000, 
      id: `follow-${message.sender_id}-${Date.now()}` 
    }
  );
};

// Show notification for join requests
const showJoinRequestNotification = (message: Message) => {
  if (!message.sender_id || !message.group_id) return;
  
  const senderName = message.sender_name || 'Someone';
  const groupName = message.group_name || 'a group';
  
  toast(
    <div className="flex items-center gap-3">
      {message.sender_avatar ? (
        <img
          src={message.sender_avatar.startsWith("/static/") 
            ? `http://localhost:8080${message.sender_avatar}` 
            : message.sender_avatar}
          alt={senderName}
          className="h-8 w-8 rounded-full object-cover"
        />
      ) : (
        <div className="h-8 w-8 rounded-full bg-yellow-600 text-white flex items-center justify-center text-sm font-semibold">
          {senderName.charAt(0).toUpperCase()}
        </div>
      )}
      <div>
        <div className="font-medium text-gray-900">New Join Request</div>
        <div className="text-sm text-gray-700">{senderName} wants to join {groupName}</div>
      </div>
    </div>,
    { 
      duration: 4000, 
      id: `join-${message.group_id}-${message.sender_id}-${Date.now()}` 
    }
  );
};

// Helper to get display content (can be extended for different content types)
const getDisplayContent = (content: any): string => {
  if (typeof content === 'string') return content;
  if (content && typeof content === 'object') {
    return content.text || JSON.stringify(content);
  }
  return String(content);
};
