"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import api from "../../../lib/axios";
import { getAvatarUrl } from "../../../lib/utils/avatar";
import type { NotificationItem } from "../types";
import toast from "react-hot-toast";
import { generateUsername } from "../../../lib/utils/username";

// Use NotificationItem from NotificationsDropdown to keep types consistent

interface UseNotificationsParams {
  onSetPage: (tab: "home" | "people" | "groups" | "profile" | "user_profile") => void;
  onSetSelectedGroupId: (id: string | null) => void;
  onSetSelectedUserProfileId: (id: string | null) => void;
  // Optional WebSocket context to auto-process incoming notification messages
  lastMessage?: any;
  user?: { id: string } | null;
}

export function useNotifications({
  onSetPage,
  onSetSelectedGroupId,
  onSetSelectedUserProfileId,
  lastMessage,
  user,
}: UseNotificationsParams) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const notificationDropdownRef = useRef<HTMLDivElement>(null);
  // Deduplication for WS-driven notifications
  const [processedNotificationIds, setProcessedNotificationIds] = useState<string[]>([]);
  // Mirror of processedNotificationIds to use inside effects without re-triggering
  const processedIdsRef = useRef<string[]>([]);
  // Deduplication for follower-related notifications (type + sender)
  const processedKeysRef = useRef<Set<string>>(new Set());

  // Deduplicate list by key: type + (related_id || sender_id || content || id)
  const dedupe = useCallback((list: any[]): NotificationItem[] => {
    const seen = new Set<string>();
    const result: NotificationItem[] = [];
    const getKey = (n: any) => {
      if (!n) return '';
      // For group events, don't dedupe purely by related_id (group_id). Each event should be distinct.
      if (n.type === 'group_event') {
        // Prefer server/explicit id; otherwise fall back to content or created_at to keep uniqueness per event.
        return `${n.type}:${n.id || n.content || (n.related_id ? `${n.related_id}:${n.created_at || ''}` : '')}`;
      }
      // Default behavior for other types (collapsing duplicates by source user/group when appropriate)
      return `${n.type}:${n.related_id || n.sender_id || n.content || n.id}`;
    };
    for (const n of list || []) {
      const key = getKey(n);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(n);
    }
    return result;
  }, []);

  // Simple UUID v4 format check (accepts lowercase/uppercase)
  const isUUID = (id?: string) =>
    !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await api.get('/api/notifications');
      const list: NotificationItem[] = response.data || [];
      // Sanitize any legacy concatenated messages and dedupe
      const sanitized = (list || []).map((n) => {
        if (!n || typeof n.content !== 'string') return n as any;
        const contentLc = n.content.toLowerCase();
        // If content starts with the final message and then repeats a base 'requested to join ...', trim the repetition
        if ((n.type === 'group_join_request' || n.type === 'join_request_accepted' || n.type === 'join_request_rejected') && /Your request to join .* was (accepted|rejected)!?/i.test(n.content)) {
          const idx = n.content.toLowerCase().indexOf(' requested to join ');
          if (idx > -1) {
            return { ...n, title: 'Group Join Request', type: 'group_join_request', content: n.content.substring(0, idx).trim() } as any;
          }
        }
        // New: if a message includes "accepted/declined your invitation to join ..." followed by an extra "invited you to join ...",
        // trim the trailing invite fragment to avoid duplication like: "... accepted your invitation to join X invited you to join X"
        if (
          (n.type === 'group_invitation' || n.type === 'group_invite' || n.type === 'group_invite_accepted' || n.type === 'group_invite_declined') &&
          (contentLc.includes('accepted your invitation to join') || contentLc.includes('declined your invitation to join')) &&
          contentLc.includes(' invited you to join ')
        ) {
          const cut = contentLc.indexOf(' invited you to join ');
          if (cut > -1) {
            return { ...n, content: n.content.substring(0, cut).trim(), title: n.title || 'Group Invitation' } as any;
          }
        }
        return n as any;
      });
      const unique = dedupe(sanitized);
      // Seed processed keys so subsequent events don't duplicate
      unique.forEach((n: any) => {
        const key = `${n.type}:${n.related_id || n.sender_id || n.content || n.id}`;
        processedKeysRef.current.add(key);
      });
      setNotifications(unique);
      setUnreadNotificationCount(unique.filter(n => !n.is_read).length);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  }, []);

  const markNotificationAsRead = useCallback(async (notificationId: string) => {
    // Find the clicked notification in current state
    const clientNotif = notifications.find(n => n.id === notificationId);
    if (!clientNotif) return false;

    // If already read, skip
    if (clientNotif.is_read) return true;

    // Optimistic UI update
    setNotifications(prev => prev.map(n => (n.id === notificationId ? { ...n, is_read: true } : n)));
    setUnreadNotificationCount(prev => Math.max(0, prev - 1));

    // Determine the server-side notification id (UUID). If the id looks synthetic, try to resolve.
    let targetId = clientNotif.id;
    let attemptedServerWrite = false;

    try {
      if (!isUUID(targetId)) {
        // Fetch latest notifications to find the real DB row
        const resp = await api.get('/api/notifications');
        const serverList: NotificationItem[] = resp.data || [];

        // Matching strategy: prefer unread items for the same type + related_id or sender
        const preferUnread = serverList.find(n =>
          !n.is_read &&
          n.type === clientNotif.type &&
          (
            (!!n.related_id && !!clientNotif.related_id && String(n.related_id) === String(clientNotif.related_id)) ||
            (!!clientNotif.sender_id && String(n.related_id || '') === String(clientNotif.sender_id))
          )
        );

        // Fallback: match by type + exact content/title when available
        const fallback = serverList.find(n =>
          n.type === clientNotif.type && (
            (!!clientNotif.content && !!n.content && n.content === clientNotif.content) ||
            (!!clientNotif.title && !!n.title && n.title === clientNotif.title)
          )
        );

        const match = preferUnread || fallback;
        if (match && isUUID(match.id)) {
          targetId = match.id;
        }
      }

      if (isUUID(targetId)) {
        attemptedServerWrite = true;
        await api.put(`/api/notifications/${targetId}/read`);
        // Single refresh to align with backend
        await fetchNotifications();
      }

      return true;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      // Only revert if we actually attempted a server write with a valid UUID and it failed.
      if (attemptedServerWrite) {
        setNotifications(prev => prev.map(n => (n.id === notificationId ? { ...n, is_read: false } : n)));
        setUnreadNotificationCount(notifications.filter(n => !n.is_read).length);
        return false;
      }
      // If we didn't attempt server write (synthetic-only), keep optimistic state.
      return true;
    }
  }, [notifications, fetchNotifications]);

  const markAllNotificationsAsRead = useCallback(async () => {
    try {
      // Optimistically update the UI
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadNotificationCount(0);
      
      // Make the API call
      await api.put('/api/notifications/read-all');
      
      // Refresh notifications to ensure consistency with the backend
      await fetchNotifications();
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      // Revert optimistic update on error
      fetchNotifications().catch(console.error);
    }
  }, [fetchNotifications]);

  const handleNotificationClick = useCallback(async (notification: NotificationItem) => {
    // Mark as read if not already read - do this first and wait for it to complete
    if (!notification.is_read && notification.id) {
      try {
        await markNotificationAsRead(notification.id);
        // Force a state update to ensure the notification is marked as read in the UI
        setNotifications(prev => 
          prev.map(n => 
            n.id === notification.id ? { ...n, is_read: true } : n
          )
        );
      } catch (error) {
        console.error('Failed to mark notification as read:', error);
      }
    }
    
    // Close the notifications dropdown after marking as read
    setShowNotifications(false);

    // Helper: click a tab when it becomes available to avoid races
    const clickWhenAvailable = (selector: string, timeoutMs = 2000, intervalMs = 50) => {
      const start = Date.now();
      const tryClick = () => {
        const el = document.querySelector(selector) as HTMLElement | null;
        if (el) {
          el.click();
          return;
        }
        if (Date.now() - start < timeoutMs) {
          setTimeout(tryClick, intervalMs);
        }
      };
      // Kick off immediately and retry until found or timeout
      setTimeout(tryClick, 0);
    };

    const pushDashboard = (subpath: string) => {
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', `/dashboard${subpath}`);
      }
    };

    switch (notification.type) {
      case 'group_event':
        if (notification.related_id) {
          onSetPage('groups');
          onSetSelectedGroupId(notification.related_id);
          pushDashboard('/groups');
          // Robustly switch to Events tab after navigation/render
          clickWhenAvailable('[data-tab="events"]');
        }
        break;
      case 'group_invite':
      case 'group_invitation':
      case 'join_request': {
        onSetPage('groups');
        pushDashboard('/groups');
        clickWhenAvailable('[data-tab="invitations"]');
        break;
      }
      case 'group_invite_accepted':
      case 'group_invite_declined':
        if (notification.related_id) {
          onSetPage('groups');
          onSetSelectedGroupId(notification.related_id);
          pushDashboard('/groups');
        } else {
          onSetPage('groups');
          pushDashboard('/groups');
        }
        break;
      case 'group_join_request': {
        const content = (notification.content || '').toLowerCase();
        const isAccepted = content.includes('accepted');
        const isRejected = content.includes('rejected');
        if (isAccepted && notification.related_id) {
          onSetPage('groups');
          onSetSelectedGroupId(notification.related_id);
          pushDashboard('/groups');
          break;
        }
        if (isRejected) {
          onSetPage('groups');
          pushDashboard('/groups');
          break;
        }
        // Base join request for creators -> open invitations tab
        onSetPage('groups');
        pushDashboard('/groups');
        clickWhenAvailable('[data-tab="invitations"]');
        break;
      }
      case 'join_request_accepted':
        if (notification.related_id) {
          onSetPage('groups');
          onSetSelectedGroupId(notification.related_id);
          pushDashboard('/groups');
        }
        break;
      case 'follow_request':
        onSetPage('profile');
        pushDashboard('/profile');
        break;
      case 'new_follower':
        if (notification.related_id) {
          onSetSelectedUserProfileId(notification.related_id);
          onSetPage('user_profile');
        }
        break;
      case 'follow_accepted':
        if (notification.related_id) {
          try {
            const res = await api.get(`/api/users/${notification.related_id}`);
            const u = res.data as { first_name: string; last_name: string };
            const username = generateUsername(u.first_name, u.last_name);
            router.push(`/profile/${username}`);
          } catch (e) {
            // Fallback: show in dashboard panel without exposing ID in URL
            onSetSelectedUserProfileId(notification.related_id);
            onSetPage('user_profile');
            pushDashboard('/profile');
          }
        }
        break;
      case 'group_post':
        if (notification.related_id) {
          router.push(`/groups/${notification.related_id}`);
        }
        break;
      case 'post_comment':
        if (notification.related_id) {
          router.push(`/posts/${notification.related_id}`);
        }
        break;
      default:
        break;
    }
  }, [markNotificationAsRead, onSetPage, onSetSelectedGroupId, onSetSelectedUserProfileId, router, setShowNotifications]);

  // Handle group invite updates (accepted/declined)
  useEffect(() => {
    const handleGroupInviteUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (!customEvent.detail) return;
      
      const { type, data } = customEvent.detail;
      if (!type || !data) return;

      const { group_id, group_name, user_id, user_name } = data;
      if (!group_id || !user_id) return;

      const isAccepted = type === 'group_invite_accepted';
      const action = isAccepted ? 'accepted' : 'declined';
      const notificationId = `group-invite-${action}-${group_id}-${user_id}`;
      const key = `group_invite_${action}:${group_id}:${user_id}`;

      // Check if we've already processed this notification
      if (processedKeysRef.current.has(key)) return;

      // Create the notification
      const newNotification: NotificationItem = {
        id: notificationId,
        type: isAccepted ? 'group_invite_accepted' : 'group_invite_declined',
        title: `Group Invite ${isAccepted ? 'Accepted' : 'Declined'}`,
        content: `${user_name || 'A user'} has ${action} your invitation to join ${group_name || 'the group'}`,
        related_id: group_id,
        sender_id: user_id,
        is_read: false,
        created_at: new Date().toISOString(),
        group_id,
        group_name,
        user_name
      } as any;

      // Update state
      setNotifications(prev => {
        // Check if this exact notification already exists
        const exists = prev.some(n => n.id === notificationId);
        if (exists) return prev;
        
        processedKeysRef.current.add(key);
        return dedupe([newNotification, ...prev]);
      });

      // Update unread count
      setUnreadNotificationCount(prev => prev + 1);

      // Show a toast notification
      toast.success(`${user_name || 'A user'} has ${action} your invitation to join ${group_name || 'the group'}`);
    };

    // Add event listener for group invite updates
    window.addEventListener('groupInviteUpdate', handleGroupInviteUpdate as EventListener);

    // Cleanup
    return () => {
      window.removeEventListener('groupInviteUpdate', handleGroupInviteUpdate as EventListener);
    };
  }, []);

  // Handle custom browser events for notifications (moved from page.tsx)
  useEffect(() => {
    const handleNewNotification = (event: CustomEvent) => {
      if (event.detail && event.detail.type === 'follow_request') {
        const senderName = event.detail.sender_name || 'Someone';
        const senderId = event.detail.sender_id;
        const key = `follow_request:${senderId}`;
        // Use functional updates so we check against the latest state
        let added = false;
        setNotifications(prev => {
          if (processedKeysRef.current.has(key)) return prev;
          const exists = prev.some(n =>
            n.type === 'follow_request' && (
              n.related_id === senderId || (n as any).sender_id === senderId || (n.content || '').toLowerCase() === `${String(senderName).toLowerCase()} wants to follow you`
            )
          );
          if (exists) return prev;
          const newNotification: NotificationItem = {
            id: `follow-${senderId}`,
            type: 'follow_request',
            title: 'New Follow Request',
            content: `${senderName} wants to follow you`,
            related_id: senderId,
            sender_id: senderId,
            is_read: false,
            created_at: new Date().toISOString(),
            sender_avatar: event.detail.sender_avatar,
            sender_name: senderName,
          } as any;
          added = true;
          processedKeysRef.current.add(key);
          return dedupe([newNotification, ...prev]);
        });
        if (added) {
          setUnreadNotificationCount(prev => prev + 1);
        }
      }
      if (event.detail && event.detail.type === 'new_follower') {
        const senderName = event.detail.sender_name || 'Someone';
        const senderId = event.detail.sender_id;
        const key = `new_follower:${senderId}`;
        let added = false;
        setNotifications(prev => {
          if (processedKeysRef.current.has(key)) return prev;
          const exists = prev.some(n =>
            n.type === 'new_follower' && (
              n.related_id === senderId || (n as any).sender_id === senderId || (n.content || '').toLowerCase() === `${String(senderName).toLowerCase()} followed you`
            )
          );
          if (exists) return prev;
          const newNotification: NotificationItem = {
            id: `new-follower-${senderId}`,
            type: 'new_follower',
            title: 'New Follower',
            content: `${senderName} followed you`,
            related_id: senderId,
            sender_id: senderId,
            is_read: false,
            created_at: new Date().toISOString(),
            sender_avatar: event.detail.sender_avatar,
            sender_name: senderName,
          } as any;
          added = true;
          processedKeysRef.current.add(key);
          return dedupe([newNotification, ...prev]);
        });
        if (added) {
          setUnreadNotificationCount(prev => prev + 1);
        }
      }
    };

    const newNotifListener = (e: Event) => handleNewNotification(e as CustomEvent);
    window.addEventListener('newNotification', newNotifListener as EventListener);
    return () => window.removeEventListener('newNotification', newNotifListener as EventListener);
  }, []);

  useEffect(() => {
    const handleRemoveNotification = (event: CustomEvent) => {
      const { type, sender_id } = event.detail || {};
      if (!type || !sender_id) return;

      setNotifications(prev => {
        const removedUnread = prev.filter(n => n.type === type && (n.related_id === sender_id || (n as any).sender_id === sender_id) && !n.is_read).length;
        if (removedUnread > 0) {
          setUnreadNotificationCount(cnt => Math.max(0, cnt - removedUnread));
        }
        return prev.filter(n => !(n.type === type && (n.related_id === sender_id || (n as any).sender_id === sender_id)));
      });
    };
    // @ts-ignore - CustomEvent typing
    window.addEventListener('removeNotification', handleRemoveNotification as any);
    return () => {
      // @ts-ignore - CustomEvent typing
      window.removeEventListener('removeNotification', handleRemoveNotification as any);
    };
  }, []);

  // Process WebSocket message for group- and follow-related notifications
  useEffect(() => {
    if (!lastMessage) return;

    try {
      // Real-time follow request (private profiles)
      if (lastMessage.type === 'follow_request') {
        const senderId = lastMessage.sender_id;
        const senderName = lastMessage.sender_name || 'Someone';
        if (!senderId) return;
        const key = `follow_request:${senderId}`;
        if (!processedIdsRef.current.includes(key)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, key].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          // Toast with avatar (no JSX in .ts file)
          toast.custom((t) => React.createElement(
            'div',
            { className: `card shadow-soft px-3 py-2 rounded-xl flex items-center gap-3 ${t.visible ? 'animate-enter' : 'animate-leave'}` },
            lastMessage.sender_avatar
              ? React.createElement('img', {
                  src: getAvatarUrl(lastMessage.sender_avatar),
                  alt: String(senderName),
                  className: 'w-8 h-8 rounded-full object-cover'
                })
              : React.createElement(
                  'div',
                  { className: 'w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-neutral-600 text-sm' },
                  String(senderName).charAt(0).toUpperCase()
                ),
            React.createElement(
              'div',
              null,
              React.createElement('p', { className: 'text-sm font-medium text-neutral-900' }, 'New Follow Request'),
              React.createElement('p', { className: 'text-sm text-neutral-700' }, `${senderName} wants to follow you`)
            )
          ), { duration: 4000, id: `toast-follow-request-${senderId}` });
          const newNotification: NotificationItem = {
            id: `follow-${senderId}-${lastMessage.timestamp || Date.now()}`,
            type: 'follow_request',
            title: 'New Follow Request',
            content: `${senderName} wants to follow you`,
            related_id: senderId,
            is_read: false,
            created_at: new Date().toISOString(),
            ...(lastMessage.sender_avatar ? { sender_avatar: lastMessage.sender_avatar } : {}),
            ...(senderName ? { sender_name: senderName } as any : {}),
          } as any;
          setNotifications(prev => dedupe([newNotification, ...prev]));
          setUnreadNotificationCount(prev => prev + 1);
        }
        return;
      }

      // Real-time new follower (public profiles)
      if (lastMessage.type === 'new_follower') {
        const senderId = lastMessage.sender_id;
        const senderName = lastMessage.sender_name || 'Someone';
        if (!senderId) return;
        const key = `new_follower:${senderId}`;
        if (!processedIdsRef.current.includes(key)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, key].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          // Toast with avatar (no JSX in .ts file)
          toast.custom((t) => React.createElement(
            'div',
            { className: `card shadow-soft px-3 py-2 rounded-xl flex items-center gap-3 ${t.visible ? 'animate-enter' : 'animate-leave'}` },
            lastMessage.sender_avatar
              ? React.createElement('img', {
                  src: getAvatarUrl(lastMessage.sender_avatar),
                  alt: String(senderName),
                  className: 'w-8 h-8 rounded-full object-cover'
                })
              : React.createElement(
                  'div',
                  { className: 'w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-neutral-600 text-sm' },
                  String(senderName).charAt(0).toUpperCase()
                ),
            React.createElement(
              'div',
              null,
              React.createElement('p', { className: 'text-sm font-medium text-neutral-900' }, 'New Follower'),
              React.createElement('p', { className: 'text-sm text-neutral-700' }, `${senderName} followed you`)
            )
          ), { duration: 4000, id: `toast-new-follower-${senderId}` });
          const newNotification: NotificationItem = {
            id: `new-follower-${senderId}-${lastMessage.timestamp || Date.now()}`,
            type: 'new_follower',
            title: 'New Follower',
            content: `${senderName} followed you`,
            related_id: senderId,
            is_read: false,
            created_at: new Date().toISOString(),
            ...(lastMessage.sender_avatar ? { sender_avatar: lastMessage.sender_avatar } : {}),
            ...(senderName ? { sender_name: senderName } as any : {}),
          } as any;
          setNotifications(prev => dedupe([newNotification, ...prev]));
          setUnreadNotificationCount(prev => prev + 1);
        }
        return;
      }

      // Real-time removal of a specific notification (e.g., on unfollow)
      if (lastMessage.type === 'notification_remove' && lastMessage.data) {
        const nType = String(lastMessage.data.notification_type || '').trim();
        const senderId = String(lastMessage.data.sender_id || '').trim();
        if (!nType || !senderId) return;

        setNotifications(prev => {
          const removedUnread = prev.filter(n => n.type === nType && (n.related_id === senderId || (n as any).sender_id === senderId) && !n.is_read).length;
          if (removedUnread > 0) {
            setUnreadNotificationCount(cnt => Math.max(0, cnt - removedUnread));
          }
          return prev.filter(n => !(n.type === nType && (n.related_id === senderId || (n as any).sender_id === senderId)));
        });

        // Clear dedupe keys so a new follow from the same user will notify again
        const key = `${nType}:${senderId}`;
        setProcessedNotificationIds(prev => {
          const next = prev.filter(k => k !== key);
          processedIdsRef.current = next;
          return next;
        });
        processedKeysRef.current.delete(key);
        return;
      }

      if (lastMessage.type === 'group_event' && lastMessage.data) {
        const uniqueSuffix = lastMessage.timestamp || Date.now();
        const eventKey = lastMessage.data.event_id
          || `${lastMessage.data.group_id}:${lastMessage.data.name || lastMessage.data.title || lastMessage.data.message}:${uniqueSuffix}`;
        if (!processedIdsRef.current.includes(eventKey)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, eventKey].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          toast.success(lastMessage.data.message, { duration: 5000, position: 'top-right', id: `group-event-${eventKey}` });
          const newNotification: NotificationItem = {
            id: `group_event-${String(eventKey)}`,
            type: 'group_event',
            title: 'New Group Event',
            content: lastMessage.data.message,
            related_id: lastMessage.data.group_id,
            is_read: false,
            created_at: new Date().toISOString(),
          } as any;
          setNotifications(prev => dedupe([newNotification, ...prev]));
          setUnreadNotificationCount(prev => prev + 1);
        }
      } else if (lastMessage.type === 'join_request') {
        const notificationId = lastMessage.data.group_id + '-request-' + lastMessage.timestamp;
        if (!processedIdsRef.current.includes(notificationId)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, notificationId].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          // Toast similar to chat message positioning
          const inviterMsg = `${lastMessage.data.requester} requested to join ${lastMessage.data.group_name}`;
          toast.success(inviterMsg, { duration: 5000, position: 'top-right', id: `toast-${notificationId}` });
          const newNotification: NotificationItem = {
            id: notificationId,
            type: 'join_request',
            title: 'Join Request',
            content: `${lastMessage.data.requester} requested to join ${lastMessage.data.group_name}`,
            related_id: lastMessage.data.group_id,
            is_read: false,
            created_at: new Date().toISOString(),
          } as any;
          setNotifications(prev => [newNotification, ...prev]);
          setUnreadNotificationCount(prev => prev + 1);
        }
      } else if (lastMessage.type === 'group_invitation' || lastMessage.type === 'group_invite') {
        const groupId = lastMessage.data?.group_id;
        const inviter = lastMessage.data?.inviter || lastMessage.sender_name || 'Someone';
        const groupName = lastMessage.data?.group_name || 'a group';
        const notificationId = `${groupId}-invite-${lastMessage.timestamp}`;
        if (!processedIdsRef.current.includes(notificationId)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, notificationId].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          // Toast at top-right like chat message toasts
          toast.success(`${inviter} invited you to join ${groupName}`, { duration: 5000, position: 'top-right', id: `toast-${notificationId}` });
          const newNotification: NotificationItem = {
            id: notificationId,
            type: 'group_invitation',
            title: 'Group Invitation',
            content: `${inviter} invited you to join ${groupName}`,
            related_id: groupId,
            is_read: false,
            created_at: new Date().toISOString(),
          } as any;
          setNotifications(prev => dedupe([newNotification, ...prev]));
          setUnreadNotificationCount(prev => prev + 1);
        }
      } else if (lastMessage.type === 'join_request_accepted') {
        const notificationId = lastMessage.data.group_id + '-accepted-' + lastMessage.timestamp;
        if (!processedIdsRef.current.includes(notificationId)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, notificationId].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          toast.success(lastMessage.data.message, { duration: 5000, position: 'top-right', id: `toast-${notificationId}` });
          setNotifications(prev => {
            let updated = false;
            const mapped = prev.map(n => {
              if (n.related_id === lastMessage.data.group_id && (n.type === 'join_request' || n.type === 'group_join_request' || n.type === 'join_request_accepted')) {
                updated = true;
                return { ...n, title: 'Group Join Request', content: lastMessage.data.message, type: 'group_join_request' } as any;
              }
              return n;
            });
            if (updated) return mapped;
            const newNotification: NotificationItem = {
              id: notificationId,
              type: 'group_join_request',
              title: 'Group Join Request',
              content: lastMessage.data.message,
              related_id: lastMessage.data.group_id,
              is_read: false,
              created_at: new Date().toISOString(),
            } as any;
            return [newNotification, ...prev];
          });
          // increment unread only if we added a new one (we did)
          setUnreadNotificationCount(prev => prev + 1);
        }
      } else if (lastMessage.type === 'join_request_rejected') {
        const notificationId = lastMessage.data.group_id + '-rejected-' + lastMessage.timestamp;
        if (!processedIdsRef.current.includes(notificationId)) {
          setProcessedNotificationIds(prev => {
            const next = [...prev, notificationId].slice(-1000);
            processedIdsRef.current = next;
            return next;
          });
          toast.success(lastMessage.data.message, { duration: 5000, position: 'top-right', id: `toast-${notificationId}` });
          setNotifications(prev => {
            let updated = false;
            const mapped = prev.map(n => {
              if (n.related_id === lastMessage.data.group_id && (n.type === 'join_request' || n.type === 'group_join_request' || n.type === 'join_request_rejected')) {
                updated = true;
                return { ...n, title: 'Group Join Request', content: lastMessage.data.message, type: 'group_join_request' } as any;
              }
              return n;
            });
            if (updated) return mapped;
            const newNotification: NotificationItem = {
              id: notificationId,
              type: 'group_join_request',
              title: 'Group Join Request',
              content: lastMessage.data.message,
              related_id: lastMessage.data.group_id,
              is_read: false,
              created_at: new Date().toISOString(),
            } as any;
            return [newNotification, ...prev];
          });
          setUnreadNotificationCount(prev => prev + 1);
        }
      } else if (lastMessage.type === 'join_request_cancelled') {
        if (lastMessage.data.group_id) {
          setNotifications(prev => prev.filter(notification => !(notification.type === 'join_request' && notification.related_id === lastMessage.data.group_id)));
          setUnreadNotificationCount(prev => Math.max(0, prev - 1));
        }
      } else if (lastMessage.type === 'member_left') {
        if (lastMessage.data.group_id && user && lastMessage.data.user_id === user.id) {
          setNotifications(prev => prev.filter(notification => notification.related_id !== lastMessage.data.group_id));
          setUnreadNotificationCount(prev => {
            const removedCount = notifications.filter(n => n.related_id === lastMessage.data.group_id && !n.is_read).length;
            return Math.max(0, prev - removedCount);
          });
        }
      }
    } catch (err) {
      console.error('Error processing WS notification:', err);
    }
  }, [lastMessage, user]);

  // Handle group invite response notifications
  useEffect(() => {
    const handleGroupInviteResponse = (event: CustomEvent) => {
      const { type, groupId, groupName, userId, userName, timestamp } = event.detail;
      const isAccepted = type === 'group_invite_accepted';
      const action = isAccepted ? 'accepted' : 'declined';
      const notificationId = `group-invite-${action}-${groupId}-${userId}-${Date.now()}`;
      
      // Skip if we've already processed this notification
      if (processedNotificationIds.includes(notificationId)) return;
      
      setProcessedNotificationIds(prev => [...prev, notificationId].slice(-1000));
      
      // Create the notification
      const newNotification: NotificationItem = {
        id: notificationId,
        type: 'group_invite_response',
        title: `Invitation ${action.charAt(0).toUpperCase() + action.slice(1)}`,
        content: `${userName} has ${action} your invitation to join ${groupName}`,
        related_id: groupId,
        is_read: false,
        created_at: timestamp || new Date().toISOString(),
        sender_id: userId,
        sender_name: userName,
      } as any;
      
      // Show toast notification
      toast.success(
        `${userName} has ${action} your invitation to join ${groupName}`,
        { 
          duration: 5000, 
          position: 'top-right',
          id: `toast-${notificationId}`
        }
      );
      
      // Add to notifications list
      setNotifications(prev => dedupe([newNotification, ...prev]));
      setUnreadNotificationCount(prev => prev + 1);
    };

    // Add event listener
    window.addEventListener('groupInviteResponse', handleGroupInviteResponse as EventListener);
    
    // Cleanup
    return () => {
      window.removeEventListener('groupInviteResponse', handleGroupInviteResponse as EventListener);
    };
  }, [processedNotificationIds]);

  // Keep unread count always in sync with the notifications array (source of truth)
  useEffect(() => {
    setUnreadNotificationCount(notifications.filter(n => !n.is_read).length);
  }, [notifications]);

  return {
    notifications,
    showNotifications,
    setShowNotifications,
    unreadNotificationCount,
    setUnreadNotificationCount,
    setNotifications,
    notificationDropdownRef,
    fetchNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    handleNotificationClick,
  } as const;
}
