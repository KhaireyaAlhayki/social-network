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
  const [unreadCounts, setUnreadCounts] = useState<{ private: Record<string, number>; groups: Record<string, number> }>({
    private: {},
    groups: {},
  });
  const [groupLastMessageTimes, setGroupLastMessageTimes] = useState<Record<string, string>>({});
  const [processedMessageIds, setProcessedMessageIds] = useState<string[]>([]);
  const [recentConversations, setRecentConversations] = useState<string[]>([]);

  // Load from localStorage on mount / user change
  useEffect(() => {
    if (!user) return;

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
  }, [user]);

  // Persist to localStorage when counts change
  useEffect(() => {
    if (!user) return;
    const key = `unreadCounts_${user.id}`;
    localStorage.setItem(key, JSON.stringify(unreadCounts));
  }, [unreadCounts, user]);

  useEffect(() => {
    if (!user) return;
    const key = `groupLastMessageTimes_${user.id}`;
    localStorage.setItem(key, JSON.stringify(groupLastMessageTimes));
  }, [groupLastMessageTimes, user]);

  // Fetch eligible users and groups when user changes
  useEffect(() => {
    if (!user) return;
    fetchEligibleUsers(user.id).then((users) => setEligibleUsers(users as ChatUser[]));
    void fetchUserGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
      setEligibleUsers(users as ChatUser[]);
    } catch (error) {
      console.error("Error fetching eligible users:", error);
    }
  }, [user]);

  // React to websocket messages for unread counts and events
  useEffect(() => {
    if (!lastMessage || !user) return;

    if (lastMessage.type === "eligible_users_update") {
      const timer = setTimeout(() => {
        void updateEligibleUsers();
      }, 300);
      return () => clearTimeout(timer);
    }

    if (lastMessage.type === "private_message" && lastMessage.sender_id !== user.id) {
      const messageId =
        lastMessage.message_id || lastMessage.id || `${lastMessage.sender_id}-${lastMessage.timestamp}`;
      if (!processedMessageIds.includes(messageId)) {
        setProcessedMessageIds((prev) => [...prev, messageId].slice(-1000));
        setUnreadCounts((prev) => {
          const next = {
            ...prev,
            private: { ...prev.private, [lastMessage.sender_id]: (prev.private[lastMessage.sender_id] || 0) + 1 },
          };
          const key = `unreadCounts_${user.id}`;
          localStorage.setItem(key, JSON.stringify(next));
          return next;
        });
      }
    }

    if (lastMessage.type === "group_message" && lastMessage.sender_id !== user.id) {
      const messageId =
        lastMessage.message_id || lastMessage.id || `${lastMessage.group_id}-${lastMessage.sender_id}-${lastMessage.timestamp}`;
      if (!processedMessageIds.includes(messageId)) {
        setProcessedMessageIds((prev) => [...prev, messageId].slice(-1000));
        setGroupLastMessageTimes((prev) => ({
          ...prev,
          [lastMessage.group_id]: lastMessage.timestamp || new Date().toISOString(),
        }));

        const isGroupChatOpen =
          chatState.isOpen && chatState.chatType === "group" && chatState.selectedGroupId === lastMessage.group_id;
        if (!isGroupChatOpen) {
          setUnreadCounts((prev) => {
            const next = {
              ...prev,
              groups: { ...prev.groups, [lastMessage.group_id]: (prev.groups[lastMessage.group_id] || 0) + 1 },
            };
            const key = `unreadCounts_${user.id}`;
            localStorage.setItem(key, JSON.stringify(next));
            return next;
          });
        }
      }
    }

    // Group events and invites -> show toast but do not handle notifications here (left to notifications hook/page)
    if (lastMessage.type === "group_event" && lastMessage.data) {
      toast.success(lastMessage.data.message, { duration: 5000, position: "top-right" });
    }
  }, [lastMessage, user, processedMessageIds, chatState, updateEligibleUsers]);

  const handleMessageActivity = useCallback(
    (userId: string) => {
      setRecentConversations((prev) => [userId, ...prev.filter((id) => id !== userId)]);
      setUnreadCounts((prev) => {
        const next = { ...prev, private: { ...prev.private, [userId]: 0 } };
        if (user) {
          const key = `unreadCounts_${user.id}`;
          localStorage.setItem(key, JSON.stringify(next));
        }
        return next;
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

  const orderedEligibleUsers = useMemo(() => {
    return [...eligibleUsers].sort((a, b) => {
      const aIdx = recentConversations.indexOf(a.id);
      const bIdx = recentConversations.indexOf(b.id);
      if (aIdx === -1 && bIdx === -1) return 0;
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    });
  }, [eligibleUsers, recentConversations]);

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
  } as const;
}
