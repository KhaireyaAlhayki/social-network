"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../../../lib/axios";
import { fetchEligibleUsers } from "../../../lib/fetchEligibleUsers";
import type { User as ChatUser } from "../../../lib/fetchEligibleUsers";
import toast from "react-hot-toast";

export interface MinimalUser {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
}

export type ChatType = "private" | "group";

export interface ChatState {
  isOpen: boolean;
  recipient: ChatUser | null;
  showUserList: boolean;
  chatType: ChatType;
  selectedGroupId?: string;
}

interface UseChatStateParams {
  user: MinimalUser | null;
  lastMessage: any | null;
}

export function useChatState({ user, lastMessage }: UseChatStateParams) {
  const [chatState, setChatState] = useState<ChatState>({
    isOpen: false,
    recipient: null,
    showUserList: true,
    chatType: "private",
  });

  const [eligibleUsers, setEligibleUsers] = useState<ChatUser[]>([]);
  const [userGroups, setUserGroups] = useState<any[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<{ private: Record<string, number>; groups: Record<string, number> }>(() => {
    try {
      if (user) {
        const key = `unreadCounts_${user.id}`;
        const saved = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return { private: {}, groups: {} };
  });
  const [groupLastMessageTimes, setGroupLastMessageTimes] = useState<Record<string, string>>(() => {
    try {
      if (user) {
        const key = `groupLastMessageTimes_${user.id}`;
        const saved = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return {};
  });
  const [processedMessageIds, setProcessedMessageIds] = useState<string[]>([]);
  const [recentConversations, setRecentConversations] = useState<string[]>([]);
  const [conversationLastMessageTimes, setConversationLastMessageTimes] = useState<Record<string, string>>(() => {
    try {
      if (user) {
        const key = `conversationLastMessageTimes_${user.id}`;
        const saved = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return {};
  });

  // Normalize various timestamp formats (ISO string, epoch seconds/millis, numeric string)
  const normalizeTimestamp = useCallback((ts?: string | number | null): string => {
    if (ts === undefined || ts === null) return new Date().toISOString();
    if (typeof ts === "number") {
      const ms = ts < 1e12 ? ts * 1000 : ts; // treat small numbers as seconds
      return new Date(ms).toISOString();
    }
    // string
    const trimmed = ts.trim();
    // numeric string
    if (/^\d+$/.test(trimmed)) {
      const num = parseInt(trimmed, 10);
      const ms = num < 1e12 ? num * 1000 : num;
      return new Date(ms).toISOString();
    }
    // attempt parse as date string
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toISOString();
    // fallback now
    return new Date().toISOString();
  }, []);

  // Track storage hydration to avoid clobbering saved values on first render
  const hasHydratedRef = useRef(false);

  // Load from localStorage on mount / user change
  useEffect(() => {
    if (!user) return;
    // mark not hydrated before reloading for a new user
    hasHydratedRef.current = false;

    try {
      const key = `unreadCounts_${user.id}`;
      const saved = localStorage.getItem(key);
      if (saved) setUnreadCounts(JSON.parse(saved));
    } catch {}

    try {
      const key = `groupLastMessageTimes_${user.id}`;
      const saved = localStorage.getItem(key);
      if (saved) setGroupLastMessageTimes(JSON.parse(saved));
    } catch {}

    try {
      const key = `conversationLastMessageTimes_${user.id}`;
      const saved = localStorage.getItem(key);
      if (saved) setConversationLastMessageTimes(JSON.parse(saved));
    } catch {}

    // finished hydration
    hasHydratedRef.current = true;
  }, [user]);

  // Persist to localStorage when counts change
  useEffect(() => {
    if (!user || !hasHydratedRef.current) return;
    const key = `unreadCounts_${user.id}`;
    localStorage.setItem(key, JSON.stringify(unreadCounts));
  }, [unreadCounts, user]);

  useEffect(() => {
    if (!user || !hasHydratedRef.current) return;
    const key = `groupLastMessageTimes_${user.id}`;
    localStorage.setItem(key, JSON.stringify(groupLastMessageTimes));
  }, [groupLastMessageTimes, user]);

  useEffect(() => {
    if (!user || !hasHydratedRef.current) return;
    const key = `conversationLastMessageTimes_${user.id}`;
    localStorage.setItem(key, JSON.stringify(conversationLastMessageTimes));
  }, [conversationLastMessageTimes, user]);

  // Clear unread counts for users who are no longer eligible for DMs
  const clearIneligibleUserCounts = useCallback((currentEligibleUsers: ChatUser[]) => {
    if (!user) return;
    
    setUnreadCounts(prevCounts => {
      const eligibleUserIds = new Set(currentEligibleUsers.map(u => u.id));
      const newPrivateCounts = { ...prevCounts.private };
      let hasChanges = false;
      
      // Check each user with unread messages
      Object.keys(prevCounts.private).forEach(userId => {
        // If user is not in eligible users and has unread messages, clear them
        if (!eligibleUserIds.has(userId) && prevCounts.private[userId] > 0) {
          console.log(`[useChatState] Clearing unread count for ineligible user: ${userId}`);
          newPrivateCounts[userId] = 0;
          hasChanges = true;
        }
      });
      
      return hasChanges 
        ? { ...prevCounts, private: newPrivateCounts }
        : prevCounts;
    });
  }, [user]);

  // Fetch eligible users and groups when user changes
  useEffect(() => {
    if (!user) return;
    
    const updateUsers = async () => {
      const users = await fetchEligibleUsers(user.id) as ChatUser[];
      setEligibleUsers(users);
      clearIneligibleUserCounts(users);
    };
    
    void updateUsers();
    void fetchUserGroups();

  }, [user, clearIneligibleUserCounts]);

  const fetchUserGroups = useCallback(async () => {
    if (!user) return;
    try {
      const response = await api.get("/api/groups/my-groups");
      setUserGroups(response.data || []);
    } catch (err) {
      console.error("Failed to fetch user groups:", err);
      setUserGroups([]);
    }
  }, [user]);

  const updateEligibleUsers = useCallback(async () => {
    if (!user) return;
    try {
      const users = await fetchEligibleUsers(user.id);
      const chatUsers = users as ChatUser[];
      setEligibleUsers(chatUsers);
      return chatUsers;
    } catch (error) {
      console.error("Error fetching eligible users:", error);
      return [];
    }
  }, [user]);

  // React to websocket messages for unread counts and events
  useEffect(() => {
    if (!lastMessage || !user) return;

    console.log('[useChatState] Processing message:', lastMessage.type, lastMessage);

    if (lastMessage.type === "eligible_users_update") {
      const timer = setTimeout(() => {
        console.log('[useChatState] Refreshing eligible users');
        updateEligibleUsers().then(users => {
          if (users) {
            clearIneligibleUserCounts(users);
          }
        });
      }, 100);
      return () => clearTimeout(timer);
    }

    if (lastMessage.type === "private_message") {
      const messageId =
        lastMessage.message_id || lastMessage.id || `${lastMessage.sender_id}-${lastMessage.timestamp}`;
      
      // Skip if we've already processed this message
      if (processedMessageIds.includes(messageId)) {
        console.log('[useChatState] Skipping already processed message:', messageId);
        return;
      }
      
      // Update last message time for this conversation
      const conversationId = lastMessage.sender_id === user.id ? lastMessage.recipient_id : lastMessage.sender_id;
      const incomingTs = normalizeTimestamp(lastMessage.timestamp);
      const prevConvTs = conversationLastMessageTimes[conversationId];
      const isPrivateChatOpen =
        chatState.isOpen && chatState.chatType === "private" && chatState.recipient?.id === lastMessage.sender_id;
      
      console.log('[useChatState] Updating conversation timestamp for:', conversationId, 'at', incomingTs);
      
      setConversationLastMessageTimes(prev => {
        const prevTs = prev[conversationId];
        if (!prevTs || new Date(incomingTs).getTime() > new Date(prevTs).getTime()) {
          return { ...prev, [conversationId]: incomingTs };
        }
        return prev;
      });

      // Only process unread counts for received messages (not our own)
      if (lastMessage.sender_id !== user.id) {
        console.log('[useChatState] Updating unread count for message from:', lastMessage.sender_id);
        
        setProcessedMessageIds((prev) => [...prev, messageId].slice(-1000));
        // Gate increments: skip if chat is open, and only increment if incoming is newer than previous
        const shouldIncrement = !isPrivateChatOpen && (!prevConvTs || new Date(incomingTs).getTime() > new Date(prevConvTs).getTime());
        if (shouldIncrement) {
          setUnreadCounts((prev) => {
            const currentCount = prev.private[lastMessage.sender_id] || 0;
            const nextCount = currentCount + 1;
            console.log(`[useChatState] Incrementing unread count for ${lastMessage.sender_id}: ${currentCount} -> ${nextCount}`);
            
            const next = {
              ...prev,
              private: { 
                ...prev.private, 
                [lastMessage.sender_id]: nextCount 
              },
            };
            
            // Persist to localStorage
            const key = `unreadCounts_${user.id}`;
            localStorage.setItem(key, JSON.stringify(next));
            
            // Also update recent conversations to move this conversation to the top
            setRecentConversations(prev => [
              lastMessage.sender_id, 
              ...prev.filter(id => id !== lastMessage.sender_id)
            ]);
            
            return next;
          });
        } else {
          console.log('[useChatState] Skipping unread increment (chat open or not newer).');
        }
      } else {
        console.log('[useChatState] Skipping own message');
      }
    }

    if (lastMessage.type === "group_message") {
      const gid = String(lastMessage.group_id);
      const messageId =
        lastMessage.message_id || lastMessage.id || `${gid}-${lastMessage.sender_id}-${lastMessage.timestamp}`;

      // Always update last message time for the group on receiver and sender.
      // Only apply if newer than what we already have to avoid out-of-order regressions.
      const incomingTs = normalizeTimestamp(
        lastMessage.timestamp || lastMessage.created_at || lastMessage.sent_at || Date.now()
      );
      const prevGroupTs = groupLastMessageTimes[gid];
      setGroupLastMessageTimes((prev) => {
        const prevTs = prev[gid];
        if (!prevTs || new Date(incomingTs).getTime() > new Date(prevTs).getTime()) {
          return { ...prev, [gid]: incomingTs };
        }
        return prev;
      });

      // Only update unread counts once per unique message
      if (!processedMessageIds.includes(messageId)) {
        setProcessedMessageIds((prev) => [...prev, messageId].slice(-1000));
        if (lastMessage.sender_id !== user.id) {
          const isGroupChatOpen =
            chatState.isOpen && chatState.chatType === "group" && chatState.selectedGroupId === gid;
          // Gate increments: skip if group chat is open, and only increment if incoming newer than last known
          const shouldIncrement = !isGroupChatOpen && (!prevGroupTs || new Date(incomingTs).getTime() > new Date(prevGroupTs).getTime());
          if (shouldIncrement) {
            setUnreadCounts((prev) => {
              const next = {
                ...prev,
                groups: { ...prev.groups, [gid]: (prev.groups[gid] || 0) + 1 },
              };
              const key = `unreadCounts_${user.id}`;
              localStorage.setItem(key, JSON.stringify(next));
              return next;
            });
          } else {
            console.log('[useChatState] Skipping group unread increment (chat open or not newer).');
          }
        }
      }
    }

    // Group events -> toast/notification is handled centrally in useNotifications to avoid duplicates
    if (lastMessage.type === "group_event" && lastMessage.data) {
      // Intentionally no toast here
    }
  }, [lastMessage, user, processedMessageIds, chatState, updateEligibleUsers]);

  const handleMessageActivity = useCallback(
    (userId: string, isNewMessage: boolean = false) => {
      console.log(`[useChatState] handleMessageActivity for user ${userId}, isNewMessage: ${isNewMessage}`);
      
      // Update recent conversations to move this conversation to the top
      setRecentConversations((prev) => {
        const updated = [userId, ...prev.filter((id) => id !== userId)];
        console.log('[useChatState] Updated recent conversations:', updated);
        return updated;
      });
      
      // Update the last message time if this is a new message being sent
      if (isNewMessage) {
        const now = new Date().toISOString();
        console.log(`[useChatState] Updating last message time for ${userId} to ${now}`);
        setConversationLastMessageTimes(prev => ({
          ...prev,
          [userId]: now
        }));
      }
      
      // Clear unread count for this conversation
      setUnreadCounts((prev) => {
        // Only update if there are actually unread messages to clear
        if (prev.private[userId] > 0) {
          console.log(`[useChatState] Clearing unread count for ${userId}`);
          const next = { 
            ...prev, 
            private: { 
              ...prev.private, 
              [userId]: 0 
            } 
          };
          
          if (user) {
            const key = `unreadCounts_${user.id}`;
            localStorage.setItem(key, JSON.stringify(next));
          }
          return next;
        }
        return prev;
      });
    },
    [user]
  );

  const clearGroupUnreadCount = useCallback(
    (groupId: string) => {
      setUnreadCounts((prev) => {
        const next = { ...prev, groups: { ...prev.groups, [groupId]: 0 } };
        if (user) {
          const key = `unreadCounts_${user.id}`;
          localStorage.setItem(key, JSON.stringify(next));
        }
        return next;
      });
    },
    [user]
  );

  // Locally record group activity (used on sender side to ensure immediate sorting)
  const recordGroupActivity = useCallback(
    (groupId: string, timestamp?: string | number) => {
      const ts = typeof timestamp === "number" ? new Date(timestamp).toISOString() : timestamp || new Date().toISOString();
      setGroupLastMessageTimes((prev) => ({ ...prev, [groupId]: ts as string }));
    },
    []
  );

  const orderedEligibleUsers = useMemo(() => {
    return [...eligibleUsers].sort((a, b) => {
      const aTime = conversationLastMessageTimes[a.id] ? new Date(conversationLastMessageTimes[a.id]).getTime() : 0;
      const bTime = conversationLastMessageTimes[b.id] ? new Date(conversationLastMessageTimes[b.id]).getTime() : 0;
      
      // Sort by most recent message first
      if (aTime > bTime) return -1;
      if (aTime < bTime) return 1;
      
      // Fall back to recent conversations if timestamps are equal or not available
      const aIdx = recentConversations.indexOf(a.id);
      const bIdx = recentConversations.indexOf(b.id);
      if (aIdx === -1 && bIdx === -1) return 0;
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    });
  }, [eligibleUsers, recentConversations, conversationLastMessageTimes]);

  const sortedUserGroups = useMemo(() => {
    return [...userGroups].sort((a, b) => {
      const aLast = groupLastMessageTimes[a.id];
      const bLast = groupLastMessageTimes[b.id];
      if (aLast && bLast) return new Date(bLast).getTime() - new Date(aLast).getTime();
      if (aLast && !bLast) return -1;
      if (!aLast && bLast) return 1;
      const aJoin = a.joined_at || a.created_at;
      const bJoin = b.joined_at || b.created_at;
      if (aJoin && bJoin) return new Date(bJoin).getTime() - new Date(aJoin).getTime();
      return 0;
    });
  }, [userGroups, groupLastMessageTimes]);

  const totalUnreadCount = useMemo(() => {
    const privateCount = Object.values(unreadCounts.private).reduce((sum, c) => sum + c, 0);
    const groupCount = Object.values(unreadCounts.groups).reduce((sum, c) => sum + c, 0);
    return privateCount + groupCount;
  }, [unreadCounts]);

  const handleOpenGroupChat = useCallback(
    (groupId: string) => {
      setChatState({ isOpen: true, recipient: null, showUserList: false, chatType: "group", selectedGroupId: groupId });
      clearGroupUnreadCount(groupId);
    },
    [clearGroupUnreadCount]
  );

  return {
    // state
    chatState,
    setChatState,
    orderedEligibleUsers,
    unreadCounts,
    userGroups,
    sortedUserGroups,
    totalUnreadCount,

    // handlers
    handleMessageActivity,
    clearGroupUnreadCount,
    handleOpenGroupChat,

    // utilities
    fetchUserGroups,
    updateEligibleUsers,
    recordGroupActivity,
  } as const;
}
