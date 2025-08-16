'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '../../lib/axios';
import toast from 'react-hot-toast';
import { User, MessageCircle, Users, Bell, Calendar, Settings, Home, UserPlus, Plus, Paperclip, X, Smile, LogOut } from 'lucide-react';
import { useWebSocket } from '../../lib/useWebSocket';
import Chat from '../chat/chat';
import GroupChat from '../chat/groupChat';
//import EmojiPicker from 'emoji-picker-react';
import { ProfilePage } from '../profile/page';
import UserProfilePage from './UserProfilePage';
import PeoplePage from './PeoplePage';
import GroupsPage from '../groups/page';
import GroupDetailPage from '../groups/[id]/page';
import { fetchEligibleUsers } from '../../lib/fetchEligibleUsers';
import ConversationList from '../chat/conversationList';
import type { User as ChatUser } from '../../lib/fetchEligibleUsers';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
}

interface Follower {
  id: string;
  follower: User;
}

function DashboardContent() {
  // All hooks at the top
  const { send, lastMessage, userStatus, isConnected } = useWebSocket(); // Get WebSocket message
  const searchParams = useSearchParams();
  const [chatState, setChatState] = useState<{
    isOpen: boolean;
    recipient: ChatUser | null;
    showUserList: boolean;
    chatType: 'private' | 'group';
    selectedGroupId?: string;
  }>({
    isOpen: false,
    recipient: null,
    showUserList: true,
    chatType: 'private'
  });
  const [selectedUserProfileId, setSelectedUserProfileId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [eligibleUsers, setEligibleUsers] = useState<ChatUser[]>([]);
  const [userGroups, setUserGroups] = useState<any[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<{
    private: { [userId: string]: number };
    groups: { [groupId: string]: number };
  }>({ private: {}, groups: {} });
  
  // Track last message timestamps for group sorting
  const [groupLastMessageTimes, setGroupLastMessageTimes] = useState<{
    [groupId: string]: string;
  }>({});
  
  // Track processed message IDs to prevent duplicate counting
  const [processedMessageIds, setProcessedMessageIds] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null); 
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const [selectedPage, setSelectedPage] = useState<'home' | 'profile' | 'people' | 'groups' | 'user_profile'>('home');

  // Check for tab parameter in URL to set initial page
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'groups') {
      setSelectedPage('groups');
    }
  }, [searchParams]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'almost_private' | 'private'>('public');
  const [followers, setFollowers] = useState<any[]>([]);
  const [allowedFollowers, setAllowedFollowers] = useState<string[]>([]);
  const [fetchingFollowers, setFetchingFollowers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [recentConversations, setRecentConversations] = useState<string[]>([]);
  const notificationDropdownRef = useRef<HTMLDivElement>(null);

  // Function to update eligible users
  const updateEligibleUsers = useCallback(async () => {
    if (user) {
      try {
        console.log('[WebSocket] Fetching updated eligible users...');
        const users = await fetchEligibleUsers(user.id);
        console.log('[WebSocket] Updated eligible users:', users);
        setEligibleUsers(users as ChatUser[]);
      } catch (error) {
        console.error('[WebSocket] Error fetching eligible users:', error);
      }
    }
  }, [user]);

  // Handle new notification events from WebSocket
  useEffect(() => {
    const handleNewNotification = (event: CustomEvent) => {
      if (event.detail && event.detail.type === 'follow_request') {
        console.log('[Dashboard] Received new follow request notification', event.detail);
        
        // Create a new notification object with the sender's actual name
        const senderName = event.detail.sender_name || 'Someone';
        const newNotification = {
          id: `follow-${event.detail.sender_id}-${Date.now()}`,
          type: 'follow_request',
          title: 'New Follow Request',
          content: `${senderName} wants to follow you`,
          related_id: event.detail.sender_id,
          is_read: false,
          created_at: new Date().toISOString(),
          sender_avatar: event.detail.sender_avatar,
          sender_name: senderName
        };
        
        // Add the new notification to the list
        setNotifications(prev => [newNotification, ...prev]);
        
        // Increment the unread notification count
        setUnreadNotificationCount(prev => prev + 1);
        
        // No toast notification here - it's handled in FollowWSListener
      }
      if (event.detail && event.detail.type === 'new_follower') {
        console.log('[Dashboard] Received new follower notification', event.detail);

        const senderName = event.detail.sender_name || 'Someone';
        const newNotification = {
          id: `new-follower-${event.detail.sender_id}-${Date.now()}`,
          type: 'new_follower',
          title: 'New Follower',
          content: `${senderName} followed you`,
          related_id: event.detail.sender_id,
          is_read: false,
          created_at: new Date().toISOString(),
          sender_avatar: event.detail.sender_avatar,
          sender_name: senderName
        };

        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      }
    };

    // Add event listener for custom newNotification event
    const eventListener = (e: Event) => handleNewNotification(e as CustomEvent);
    window.addEventListener('newNotification', eventListener as EventListener);

    // Initial data fetch
    checkAuth();
    fetchPosts();
    fetchNotifications();

    // Cleanup event listener on component unmount
    return () => {
      window.removeEventListener('newNotification', eventListener as EventListener);
    };
  }, []);

  // Handle notification removal events from WebSocket (e.g., unfollow or cancel request)
  useEffect(() => {
    const handleRemoveNotification = (event: CustomEvent) => {
      const { type, sender_id } = event.detail || {};
      if (!type || !sender_id) return;

      setNotifications(prev => {
        // Count how many matching notifications are currently unread to adjust count
        const removedUnread = prev.filter(n => n.type === type && (n.related_id === sender_id || n.sender_id === sender_id) && !n.is_read).length;
        if (removedUnread > 0) {
          setUnreadNotificationCount(cnt => Math.max(0, cnt - removedUnread));
        }
        return prev.filter(n => !(n.type === type && (n.related_id === sender_id || n.sender_id === sender_id)));
      });
    };
    // @ts-ignore - CustomEvent typing
    window.addEventListener('removeNotification', handleRemoveNotification as any);
    return () => {
      // @ts-ignore - CustomEvent typing
      window.removeEventListener('removeNotification', handleRemoveNotification as any);
    };
  }, []);

  // Handle URL parameters for group selection
  useEffect(() => {
    const viewParam = searchParams.get('view');
    const groupParam = searchParams.get('id');
    
    if (viewParam === 'group' && groupParam) {
      setSelectedPage('groups');
      setSelectedGroupId(groupParam);
      // Clear the URL parameters after processing
      router.replace('/dashboard');
    } else {
      const oldGroupParam = searchParams.get('group');
      if (oldGroupParam && userGroups.length > 0) {
        // Check if the group exists in user's groups
        const groupExists = userGroups.find(g => g.id === oldGroupParam);
        if (groupExists) {
          setSelectedPage('groups');
          setSelectedGroupId(oldGroupParam);
          // Clear the URL parameter after processing
          router.replace('/dashboard');
        }
      }
    }
  }, [searchParams, userGroups, router]);

  // Load unread counts from localStorage on mount
  useEffect(() => {
    if (user) {
      const storageKey = `unreadCounts_${user.id}`;
      const savedCounts = localStorage.getItem(storageKey);
      console.log('[DEBUG] Loading unread counts for user:', user.id);
      console.log('[DEBUG] Saved counts from localStorage:', savedCounts);
      
      if (savedCounts) {
        try {
          const parsed = JSON.parse(savedCounts);
          console.log('[DEBUG] Parsed unread counts:', parsed);
          setUnreadCounts(parsed);
        } catch (error) {
          console.error('Error parsing saved unread counts:', error);
        }
      } else {
        console.log('[DEBUG] No saved unread counts found, starting fresh');
      }
    }
  }, [user]);

  // Load group last message times from localStorage on mount
  useEffect(() => {
    if (user) {
      const storageKey = `groupLastMessageTimes_${user.id}`;
      const savedTimes = localStorage.getItem(storageKey);
      console.log('[DEBUG] Loading group last message times for user:', user.id);
      console.log('[DEBUG] Saved times from localStorage:', savedTimes);
      
      if (savedTimes) {
        try {
          const parsed = JSON.parse(savedTimes);
          console.log('[DEBUG] Parsed group last message times:', parsed);
          setGroupLastMessageTimes(parsed);
        } catch (error) {
          console.error('Error parsing saved group last message times:', error);
        }
      } else {
        console.log('[DEBUG] No saved group last message times found, starting fresh');
      }
    }
  }, [user]);

  // Save unread counts to localStorage whenever they change
  useEffect(() => {
    if (user) {
      const storageKey = `unreadCounts_${user.id}`;
      console.log('[DEBUG] Auto-saving unread counts to localStorage:', unreadCounts);
      localStorage.setItem(storageKey, JSON.stringify(unreadCounts));
    }
  }, [unreadCounts, user]);

  // Save group last message times to localStorage whenever they change
  useEffect(() => {
    if (user) {
      const storageKey = `groupLastMessageTimes_${user.id}`;
      console.log('[DEBUG] Auto-saving group last message times to localStorage:', groupLastMessageTimes);
      localStorage.setItem(storageKey, JSON.stringify(groupLastMessageTimes));
    }
  }, [groupLastMessageTimes, user]);

  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api.get(`/api/users/${user.id}/followers`).then(res => {
        setFollowers(Array.isArray(res.data) ? res.data : []);
      }).catch(() => setFollowers([])).finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

  useEffect(() => {
    if (user) {
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
      });
      // Fetch user groups for group chat
      fetchUserGroups();
    }
  }, [user]);

  // Initial fetch of eligible users
  useEffect(() => {
    updateEligibleUsers();
  }, [updateEligibleUsers]);

  // Handle WebSocket messages for real-time updates
  useEffect(() => {
    if (lastMessage?.type === 'eligible_users_update') {
      console.log('[WebSocket] Received eligible_users_update:', lastMessage);
      // Add a small delay to ensure backend has processed the follow/unfollow
      const timer = setTimeout(() => {
        updateEligibleUsers();
      }, 300);
      
      return () => clearTimeout(timer);
    }
  }, [lastMessage, updateEligibleUsers]);

  // Handle WebSocket messages for real-time updates
  useEffect(() => {
    if (!lastMessage || !user) return;

    // Handle unread message counts for notifications with message ID tracking
    if (lastMessage.type === 'private_message' && lastMessage.sender_id !== user.id) {
      // Create unique message ID for deduplication
      const messageId = lastMessage.message_id || lastMessage.id || `${lastMessage.sender_id}-${lastMessage.timestamp}`;
      
      // Only process if we haven't seen this message before
      if (!processedMessageIds.includes(messageId)) {
        console.log('[DEBUG] Processing new private message ID:', messageId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, messageId].slice(-1000));
        
        // Increment unread count for private messages
        setUnreadCounts(prev => {
          const newCounts = {
            ...prev,
            private: {
              ...prev.private,
              [lastMessage.sender_id]: (prev.private[lastMessage.sender_id] || 0) + 1
            }
          };
          // Save to localStorage immediately
          const storageKey = `unreadCounts_${user.id}`;
          console.log('[DEBUG] WebSocket - Saving private message unread count:', newCounts);
          localStorage.setItem(storageKey, JSON.stringify(newCounts));
          return newCounts;
        });
      } else {
        console.log('[DEBUG] Skipping duplicate private message ID:', messageId);
      }
    }
    
    if (lastMessage.type === 'group_message' && lastMessage.sender_id !== user.id) {
      // Create unique message ID for deduplication
      const messageId = lastMessage.message_id || lastMessage.id || `${lastMessage.group_id}-${lastMessage.sender_id}-${lastMessage.timestamp}`;
      
      // Only process if we haven't seen this message before
      if (!processedMessageIds.includes(messageId)) {
        console.log('[DEBUG] Processing new group message ID:', messageId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, messageId].slice(-1000));
        
        // Check if the group chat window is currently open for this specific group
        const isGroupChatOpen = chatState.isOpen && chatState.chatType === 'group' && chatState.selectedGroupId === lastMessage.group_id;
        
        // Update last message timestamp for group sorting (always, regardless of chat window state)
        setGroupLastMessageTimes(prev => ({
          ...prev,
          [lastMessage.group_id]: lastMessage.timestamp || new Date().toISOString()
        }));
        
        if (!isGroupChatOpen) {
          // Only increment unread count if the group chat window is NOT open
          setUnreadCounts(prev => {
            const newCounts = {
              ...prev,
              groups: {
                ...prev.groups,
                [lastMessage.group_id]: (prev.groups[lastMessage.group_id] || 0) + 1
              }
            };
            // Save to localStorage immediately
            const storageKey = `unreadCounts_${user.id}`;
            console.log('[DEBUG] WebSocket - Saving group message unread count:', newCounts);
            localStorage.setItem(storageKey, JSON.stringify(newCounts));
            return newCounts;
          });
        } else {
          console.log('[DEBUG] Skipping group message unread count - chat window is open for group:', lastMessage.group_id);
        }
      } else {
        console.log('[DEBUG] Skipping duplicate group message ID:', messageId);
      }
    }

    // Handle group event notifications
    if (lastMessage.type === 'group_event' && lastMessage.data) {
      console.log('Received group event notification:', lastMessage.data);
      
      // Create unique notification ID for deduplication
      const notificationId = lastMessage.data.event_id || lastMessage.data.group_id + '-' + lastMessage.timestamp;
      
      // Only process if we haven't seen this notification before
      if (!processedMessageIds.includes(notificationId)) {
        console.log('[DEBUG] Processing new event notification ID:', notificationId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, notificationId].slice(-1000));
        
        // Show toast notification
        toast.success(lastMessage.data.message, {
          duration: 5000,
          position: 'top-right',
        });
        
        // Add to notifications list and increment unread count
        const newNotification = {
          id: notificationId,
          type: 'group_event',
          title: 'New Group Event',
          content: lastMessage.data.message,
          related_id: lastMessage.data.group_id,
          is_read: false,
          created_at: new Date().toISOString()
        };
        
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      } else {
        console.log('[DEBUG] Skipping duplicate event notification ID:', notificationId);
      }
    }

    // Handle eligible users updates in real-time
    if (lastMessage.type === 'eligible_users_update') {
      console.log('Received eligible users update via WebSocket');
      
      // Refresh eligible users list immediately
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
        console.log('Eligible users list updated in real-time');
      }).catch(error => {
        console.error('Error refreshing eligible users:', error);
      });
    }
    
    // Handle group invitations and join requests in all pages
    if (lastMessage.type === 'group_invite') {
      // Create unique notification ID for deduplication
      const notificationId = lastMessage.data.group_id + '-invite-' + lastMessage.timestamp;
      
      // Only process if we haven't seen this notification before
      if (!processedMessageIds.includes(notificationId)) {
        console.log('[DEBUG] Processing new group invite notification ID:', notificationId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, notificationId].slice(-1000));
        
        // Show toast notification for new group invitation
        toast.success(`${lastMessage.data.inviter} invited you to join ${lastMessage.data.group_name}!`)
        
        // Add to notifications list and increment unread count
        const newNotification = {
          id: notificationId,
          type: 'group_invite',
          title: 'Group Invitation',
          content: `${lastMessage.data.inviter} invited you to join ${lastMessage.data.group_name}`,
          related_id: lastMessage.data.group_id,
          is_read: false,
          created_at: new Date().toISOString()
        };
        
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      } else {
        console.log('[DEBUG] Skipping duplicate group invite notification ID:', notificationId);
      }
    } else if (lastMessage.type === 'join_request') {
      // Create unique notification ID for deduplication
      const notificationId = lastMessage.data.group_id + '-request-' + lastMessage.timestamp;
      
      // Only process if we haven't seen this notification before
      if (!processedMessageIds.includes(notificationId)) {
        console.log('[DEBUG] Processing new join request notification ID:', notificationId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, notificationId].slice(-1000));
        
        // Show toast notification for new join request
        toast(`${lastMessage.data.requester} requested to join ${lastMessage.data.group_name}`, {
          icon: 'ℹ️',
          duration: 5000,
        })
        
        // Add to notifications list and increment unread count
        const newNotification = {
          id: notificationId,
          type: 'join_request',
          title: 'Join Request',
          content: `${lastMessage.data.requester} requested to join ${lastMessage.data.group_name}`,
          related_id: lastMessage.data.group_id,
          is_read: false,
          created_at: new Date().toISOString()
        };
        
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      } else {
        console.log('[DEBUG] Skipping duplicate join request notification ID:', notificationId);
      }
    } else if (lastMessage.type === 'join_request_accepted') {
      // Create unique notification ID for deduplication
      const notificationId = lastMessage.data.group_id + '-accepted-' + lastMessage.timestamp;
      
      // Only process if we haven't seen this notification before
      if (!processedMessageIds.includes(notificationId)) {
        console.log('[DEBUG] Processing new join request accepted notification ID:', notificationId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, notificationId].slice(-1000));
        
        // Show toast notification when your join request is accepted
        toast.success(`${lastMessage.data.message}`)
        
        // Add to notifications list and increment unread count
        const newNotification = {
          id: notificationId,
          type: 'join_request_accepted',
          title: 'Join Request Accepted',
          content: lastMessage.data.message,
          related_id: lastMessage.data.group_id,
          is_read: false,
          created_at: new Date().toISOString()
        };
        
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      } else {
        console.log('[DEBUG] Skipping duplicate join request accepted notification ID:', notificationId);
      }
    } else if (lastMessage.type === 'join_request_rejected') {
      // Create unique notification ID for deduplication
      const notificationId = lastMessage.data.group_id + '-rejected-' + lastMessage.timestamp;
      
      // Only process if we haven't seen this notification before
      if (!processedMessageIds.includes(notificationId)) {
        console.log('[DEBUG] Processing new join request rejected notification ID:', notificationId);
        
        // Add to processed messages (keep only last 1000 to prevent memory issues)
        setProcessedMessageIds(prev => [...prev, notificationId].slice(-1000));
        
        // Show toast notification when your join request is rejected
        toast.error(`${lastMessage.data.message}`)
        
        // Add to notifications list and increment unread count
        const newNotification = {
          id: notificationId,
          type: 'join_request_rejected',
          title: 'Join Request Rejected',
          content: lastMessage.data.message,
          related_id: lastMessage.data.group_id,
          is_read: false,
          created_at: new Date().toISOString()
        };
        
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadNotificationCount(prev => prev + 1);
      } else {
        console.log('[DEBUG] Skipping duplicate join request rejected notification ID:', notificationId);
      }
    } else if (lastMessage.type === 'join_request_cancelled') {
      // Remove join request notification from bell when cancelled
      if (lastMessage.data.group_id) {
        setNotifications(prev => prev.filter(notification => 
          !(notification.type === 'join_request' && notification.related_id === lastMessage.data.group_id)
        ));
        // Decrease unread count if the removed notification was unread
        setUnreadNotificationCount(prev => Math.max(0, prev - 1));
      }
    } else if (lastMessage.type === 'member_left') {
      // Remove all group-related notifications when user leaves a group
      if (lastMessage.data.group_id && lastMessage.data.user_id === user.id) {
        setNotifications(prev => prev.filter(notification => 
          notification.related_id !== lastMessage.data.group_id
        ));
        // Recalculate unread count
        setUnreadNotificationCount(prev => {
          const removedCount = notifications.filter(n => 
            n.related_id === lastMessage.data.group_id && !n.is_read
          ).length;
          return Math.max(0, prev - removedCount);
        });
      }
    }
    
    // Legacy support for other message types
    if (lastMessage.type === 'user_registered' || 
        lastMessage.type === 'follow_relationship_changed') {
      console.log('Received legacy real-time update:', lastMessage.type);
      
      // Refresh eligible users list
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
      }).catch(error => {
        console.error('Error refreshing eligible users:', error);
      });
    }
  }, [lastMessage, user]);

  // Auto-refresh posts every 10 seconds for smooth updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (selectedPage === 'home') {
        fetchPosts();
      }
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [selectedPage]);

  // Close notifications dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationDropdownRef.current && !notificationDropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  // Auto-refresh user data every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (user) {
        checkAuth(); // This will update user data if needed
      }
    }, 60000); // 60 seconds
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api.get(`/api/users/${user.id}/followers`).then(res => {
        setFollowers(res.data);
      }).catch(() => setFollowers([])).finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

  const fetchPosts = async () => {
    setFeedLoading(true);
    try { // TODO: add pagination api/all-posts
      const res = await api.get('/api/posts', { withCredentials: true });
      setPosts(res.data);
    } catch {
      setPosts([]);
    } finally {
      setFeedLoading(false);
    }
  };

  const checkAuth = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
    } catch (error) {
      // User not authenticated, redirect to login
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await api.get('/api/notifications');
      setNotifications(response.data || []);
      const unreadCount = (response.data || []).filter((n: any) => !n.is_read).length;
      setUnreadNotificationCount(unreadCount);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await api.put(`/api/notifications/${notificationId}/read`);
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
      );
      setUnreadNotificationCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      await api.put('/api/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadNotificationCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
      setUser(null);
      router.push('/login');
      toast.success('Logged out successfully');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    // Create optimistic post
    const optimisticId = 'temp-' + Date.now();
    const now = new Date();
    const optimisticPost = {
      id: optimisticId,
      user_id: user!.id,
      content: postContent,
      image_path: postImage ? URL.createObjectURL(postImage) : null, // Show preview for optimistic
      privacy,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      user: {
        id: user!.id,
        first_name: user!.first_name,
        last_name: user!.last_name,
        avatar_path: user!.avatar_path,
      },
    };
    setPosts(prev => [optimisticPost, ...((prev ?? []))]);

    try {
      const formData = new FormData();
      formData.append('content', postContent);
      formData.append('privacy', privacy);
      if (postImage) formData.append('image', postImage);
      if (privacy === 'private') {
        allowedFollowers.forEach(fid => formData.append('allowed_followers', fid));
      }
      await api.post('/api/posts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true, // Ensure cookies/session are sent
      });
      toast.success('Post created!');
      setPostContent('');
      setPostImage(null);
      setPrivacy('public');
      setAllowedFollowers([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchPosts(); // Refresh feed with real data
    } catch (err: any) {
      // Remove optimistic post
      setPosts(prev => (prev ?? []).filter(p => p.id !== optimisticId));
      toast.error(err.response?.data?.error || 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  // Helper to get full avatar URL
  const getAvatarUrl = (avatarPath?: string) => {
    if (!avatarPath) return undefined;
    if (avatarPath.startsWith('/static/uploads/')) {
      return `http://localhost:8080${avatarPath}`;
    }
    return avatarPath;
  };

  // Handle opening group chat from group detail page
  const handleOpenGroupChat = useCallback((groupId: string) => {
    // Open chat with group chat tab selected (keep group detail view open)
    setChatState({
      isOpen: true,
      recipient: null,
      showUserList: false,
      chatType: 'group',
      selectedGroupId: groupId
    });
    
    // Clear any unread count for this group
    clearGroupUnreadCount(groupId);
  }, []);

  // Fetch user groups for group chat
  const fetchUserGroups = async () => {
    if (!user) return;
    try {
      const response = await api.get('/api/groups/my-groups');
      setUserGroups(response.data || []);
    } catch (error) {
      console.error('Failed to fetch user groups:', error);
      setUserGroups([]);
    }
  };

  function isUser(obj: any): obj is { id: string; name: string; avatar?: string } {
    return obj && typeof obj === 'object' && typeof obj.id === 'string' && typeof obj.name === 'string';
  }

  const handleMessageActivity = (userId: string) => {
    setRecentConversations(prev => [
      userId,
      ...prev.filter(id => id !== userId)
    ]);
    // Clear unread count when opening a conversation
    setUnreadCounts(prev => {
      const newCounts = {
        ...prev,
        private: {
          ...prev.private,
          [userId]: 0
        }
      };
      // Save to localStorage immediately
      if (user) {
        const storageKey = `unreadCounts_${user.id}`;
        console.log('[DEBUG] Clearing private unread count for user:', userId, newCounts);
        localStorage.setItem(storageKey, JSON.stringify(newCounts));
      }
      return newCounts;
    });
  };

  // Function to clear group unread count
  const clearGroupUnreadCount = (groupId: string) => {
    setUnreadCounts(prev => {
      const newCounts = {
        ...prev,
        groups: {
          ...prev.groups,
          [groupId]: 0
        }
      };
      // Save to localStorage immediately
      if (user) {
        const storageKey = `unreadCounts_${user.id}`;
        console.log('[DEBUG] Clearing group unread count for group:', groupId, newCounts);
        localStorage.setItem(storageKey, JSON.stringify(newCounts));
      }
      return newCounts;
    });
  };

  // Calculate total unread count
  const totalUnreadCount = useMemo(() => {
    const privateCount = Object.values(unreadCounts.private).reduce((sum, count) => sum + count, 0);
    const groupCount = Object.values(unreadCounts.groups).reduce((sum, count) => sum + count, 0);
    return privateCount + groupCount;
  }, [unreadCounts]);

  // Order eligible users by recency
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

  // Sort groups by last interaction, then by join date
  const sortedUserGroups = useMemo(() => {
    return [...userGroups].sort((a, b) => {
      const aLastMessage = groupLastMessageTimes[a.id];
      const bLastMessage = groupLastMessageTimes[b.id];
      
      // If both groups have messages, sort by last message time (most recent first)
      if (aLastMessage && bLastMessage) {
        return new Date(bLastMessage).getTime() - new Date(aLastMessage).getTime();
      }
      
      // If only one has messages, prioritize the one with messages
      if (aLastMessage && !bLastMessage) return -1;
      if (!aLastMessage && bLastMessage) return 1;
      
      // If neither has messages, sort by join date (most recent first)
      // Assuming groups have a created_at or joined_at field
      const aJoinDate = a.joined_at || a.created_at;
      const bJoinDate = b.joined_at || b.created_at;
      
      if (aJoinDate && bJoinDate) {
        return new Date(bJoinDate).getTime() - new Date(aJoinDate).getTime();
      }
      
      return 0;
    });
  }, [userGroups, groupLastMessageTimes]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }  
    
if (!user) {
  return null;
}

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">Social Network</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="relative" ref={notificationDropdownRef}>
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={`p-2 relative ${showNotifications ? 'text-blue-500' : 'text-gray-400 hover:text-gray-500'}`}
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <Bell className="h-6 w-6" />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                      {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                    </span>
                  )}
                </button>
                
                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-hidden">
                    <div className="p-4 border-b border-gray-200">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-gray-900">Notifications</h3>
                        {unreadNotificationCount > 0 && (
                          <button
                            onClick={markAllNotificationsAsRead}
                            className="text-sm text-blue-600 hover:text-blue-800"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                    </div>
                    
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-gray-500">
                          <Bell className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                          <p>No notifications yet</p>
                        </div>
                      ) : (
                        notifications.map((notification) => {
                          const handleNotificationClick = () => {
                            // Mark as read if unread
                            if (!notification.is_read) {
                              markNotificationAsRead(notification.id);
                            }
                            
                            // Close notifications dropdown
                            setShowNotifications(false);
                            
                            // Navigate based on notification type
                            switch (notification.type) {
                              case 'group_event':
                                // Navigate to group events section under dashboard URL
                                if (notification.related_id) {
                                  setSelectedPage('groups');
                                  setSelectedGroupId(notification.related_id);
                                  // Set active tab to events after navigation
                                  setTimeout(() => {
                                    const eventsTab = document.querySelector('[data-tab="events"]') as HTMLElement;
                                    if (eventsTab) eventsTab.click();
                                  }, 100);
                                }
                                break;
                                
                              case 'group_invite':
                              case 'group_invitation':
                                // Navigate to groups page invitations tab
                                setSelectedPage('groups');
                                // Set active tab to invitations after navigation
                                setTimeout(() => {
                                  const invitationsTab = document.querySelector('[data-tab="invitations"]') as HTMLElement;
                                  if (invitationsTab) invitationsTab.click();
                                }, 100);
                                break;
                                
                              case 'join_request':
                              case 'group_join_request':
                                // Navigate to groups page invitations tab
                                setSelectedPage('groups');
                                // Set active tab to invitations after navigation
                                setTimeout(() => {
                                  const invitationsTab = document.querySelector('[data-tab="invitations"]') as HTMLElement;
                                  if (invitationsTab) invitationsTab.click();
                                }, 100);
                                break;
                                
                              case 'join_request_accepted':
                                // Navigate to the group that accepted the user
                                if (notification.related_id) {
                                  setSelectedPage('groups');
                                  setSelectedGroupId(notification.related_id);
                                }
                                break;
                                
                              case 'follow_request':
                                // Navigate to profile page where follow requests appear
                                setSelectedPage('profile');
                                break;
                                
                              case 'new_follower':
                                // Open the follower's profile inside the dashboard shell
                                if (notification.related_id) {
                                  setSelectedUserProfileId(notification.related_id);
                                  setSelectedPage('user_profile');
                                }
                                break;
                                
                              case 'follow_accepted':
                                // Navigate to the user's profile who accepted the follow
                                if (notification.related_id) {
                                  router.push(`/profile/${notification.related_id}`);
                                }
                                break;
                                
                              case 'group_post':
                                // Navigate to group posts section
                                if (notification.related_id) {
                                  router.push(`/groups/${notification.related_id}?tab=posts`);
                                }
                                break;
                                
                              case 'post_comment':
                                // Navigate to the specific post
                                if (notification.related_id) {
                                  router.push(`/posts/${notification.related_id}`);
                                }
                                break;
                                
                              default:
                                // For other notification types, just mark as read
                                console.log('Unknown notification type:', notification.type);
                                break;
                            }
                          };
                          
                          return (
                          <div
                            key={notification.id}
                            onClick={handleNotificationClick}
                            className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${
                              !notification.is_read ? 'bg-blue-50' : ''
                            }`}
                          >
                            <div className="flex items-start space-x-3">
                              <div className={`flex-shrink-0 w-2 h-2 rounded-full mt-2 ${
                                !notification.is_read ? 'bg-blue-500' : 'bg-gray-300'
                              }`} />
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm font-medium ${
                                  !notification.is_read ? 'text-gray-900' : 'text-gray-600'
                                }`}>
                                  {notification.title}
                                </p>
                                <p className={`text-sm mt-1 ${
                                  !notification.is_read ? 'text-gray-700' : 'text-gray-500'
                                }`}>
                                  {notification.content}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                  {new Date(notification.created_at).toLocaleDateString()} at{' '}
                                  {new Date(notification.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                      )}
                    </div>
                  </div>
                )}
              </div>
              <button 
                    onClick={() => {
                      setChatState({
                        isOpen: !chatState.isOpen,
                        recipient: null,
                        showUserList: true,
                        chatType: 'private'
                      });
                    }}
                    className={`p-2 relative ${chatState.isOpen ? 'text-blue-500' : 'text-gray-400 hover:text-gray-500'}`}
                    title="Messages"
                    aria-label="Messages"
                  >
                    <MessageCircle className="h-6 w-6" />
                    {totalUnreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                        {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                      </span>
                    )}
                  </button>
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  {user.avatar_path ? (
                    <img
                      src={getAvatarUrl(user.avatar_path)}
                      alt={`${user.first_name} ${user.last_name}`}
                      className="h-8 w-8 rounded-full cursor-pointer"
                      onClick={() => setSelectedPage('profile')}
                    />
                  ) : (
                    <div
                      className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center cursor-pointer"
                      onClick={() => setSelectedPage('profile')}
                    >
                      <User className="h-4 w-4 text-white" />
                    </div>
                  )}
                  <span className="text-sm font-medium text-gray-700">
                    {user.first_name} {user.last_name}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-gray-500"
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            <button
              onClick={() => setSelectedPage('home')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'home' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Home className="h-5 w-5" />
              <span>Home</span>
            </button>
            <button
              onClick={() => setSelectedPage('people')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'people' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Users className="h-5 w-5" />
              <span>People</span>
            </button>
            <button
              onClick={() => setSelectedPage('groups')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'groups' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Users className="h-5 w-5" />
              <span>Groups</span>
            </button>
            <button
              onClick={() => setSelectedPage('profile')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'profile' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <User className="h-5 w-5" />
              <span>Profile</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {selectedPage === 'user_profile' && selectedUserProfileId ? (
            <UserProfilePage userId={selectedUserProfileId} onBack={() => { setSelectedUserProfileId(null); setSelectedPage('home'); }} />
          ) : selectedPage === 'profile' ? (
            <ProfilePage />
          ) : selectedPage === 'people' ? (
            <PeoplePage />
          ) : selectedPage === 'groups' ? (
            selectedGroupId ? (
              <div>
                <button
                  onClick={() => setSelectedGroupId(null)}
                  className="mb-4 flex items-center text-gray-600 hover:text-gray-800 transition-colors"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back to Groups
                </button>
                <GroupDetailPage 
                  groupId={selectedGroupId} 
                  onOpenGroupChat={handleOpenGroupChat} 
                  unreadCount={unreadCounts.groups[selectedGroupId] || 0}
                />
              </div>
            ) : (
              <GroupsPage onGroupSelect={setSelectedGroupId} />
            )
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Sidebar */}
              <div className="lg:col-span-1">
                <div className="card p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
                  <div className="space-y-3">
                    <button className="w-full btn btn-primary">
                      Create Post
                    </button>
                    <button className="w-full btn btn-outline">
                      Create Group
                    </button>
                    <button className="w-full btn btn-outline">
                      Find People
                    </button>
                  </div>
                </div>
              </div>
              {/* Main Feed */}
              <div className="lg:col-span-2">
                <div className="card p-6 mb-6 bg-white shadow-lg rounded-xl border border-gray-100">
                  <form onSubmit={handlePostSubmit} encType="multipart/form-data" className="space-y-6">
                    <div className="flex items-center space-x-3 mb-4">
                      {user.avatar_path ? (
                        <img
                          src={getAvatarUrl(user.avatar_path)}
                          alt={`${user.first_name} ${user.last_name}`}
                          className="h-12 w-12 rounded-full border-2 border-primary-200 shadow-sm object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-primary-600 flex items-center justify-center">
                          <User className="h-6 w-6 text-white" />
                        </div>
                      )}
                      <div className="flex-1">
                        <label htmlFor="post-content" className="sr-only">Post Content</label>
                        <textarea
                          id="post-content"
                          placeholder="What's on your mind?"
                          className="input resize-none w-full min-h-[60px] border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-primary-300 focus:border-primary-400 transition text-base bg-gray-50 shadow-sm"
                          rows={3}
                          value={postContent}
                          onChange={e => setPostContent(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                      <div className="flex flex-col space-y-2">
                        <label htmlFor="post-image" className="text-sm font-medium">Add Photo or GIF:</label>
                        <input
                          id="post-image"
                          type="file"
                          accept="image/*,image/gif"
                          ref={fileInputRef}
                          className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 transition"
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setPostImage(e.target.files[0]);
                            } else {
                              setPostImage(null);
                            }
                          }}
                        />
                        {postImage && (
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-xs text-gray-500">{postImage.name}</span>
                            <button
                              type="button"
                              className="px-2 py-1 bg-red-100 text-red-600 rounded hover:bg-red-200"
                              onClick={() => {
                                setPostImage(null);
                                if (fileInputRef.current) fileInputRef.current.value = '';
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col space-y-2">
                        <span className="text-sm font-semibold text-gray-700">Privacy & Allowed Followers</span>
                      <div className="flex items-center space-x-2">
                        <label htmlFor="privacy-select" className="text-sm font-medium">Privacy:</label>
                        <select
                          id="privacy-select"
                            className="input border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-300 focus:border-primary-400 transition text-sm bg-gray-50 shadow-sm"
                          value={privacy}
                          onChange={e => setPrivacy(e.target.value as any)}
                        >
                          <option value="public">Public</option>
                          <option value="almost_private">Almost Private (Followers)</option>
                          <option value="private">Private (Selected Followers)</option>
                        </select>
                      </div>
                        {privacy === 'almost_private' && (
                          <div className="mt-1 text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded px-3 py-2">
                            Only your followers <b>(and you)</b> will be able to see this post.
                          </div>
                        )}
                      {privacy === 'private' && (
                          <div className="flex flex-col mt-2">
                            <label htmlFor="allowed-followers-select" className="text-sm font-medium mb-1">Allowed Followers:</label>
                            {(followers ?? []).length === 0 ? (
                              <div className="flex flex-col items-start bg-yellow-50 border border-yellow-200 rounded p-3 mb-2">
                                <span className="text-sm text-yellow-800 mb-2">You have no followers yet. Go to the People page to find and follow users!</span>
                                <button
                                  type="button"
                                  className="inline-block px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 transition text-sm font-medium"
                                  onClick={() => setSelectedPage('people')}
                                >
                                  Go to People
                                </button>
                              </div>
                            ) : (
                              <div className="flex-1">
                                {/* Selected followers as chips */}
                                <div className="flex flex-wrap gap-2 mb-2">
                                  {allowedFollowers.length === 0 && (
                                    <span className="text-xs text-gray-400">No followers selected</span>
                                  )}
                                  {(followers ?? [])
                                    .filter(f => allowedFollowers.includes(f.follower.id))
                                    .map(f => (
                                      <span key={f.follower.id} className="flex items-center bg-primary-100 text-primary-700 rounded-full px-3 py-1 text-xs font-medium shadow hover:bg-primary-200 transition">
                                        {f.follower.avatar_path ? (
                                          <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-5 h-5 rounded-full mr-2" />
                                        ) : (
                                          <span className="w-5 h-5 rounded-full bg-primary-300 flex items-center justify-center mr-2">
                                            <User className="h-3 w-3 text-white" />
                                          </span>
                                        )}
                                        {f.follower.first_name} {f.follower.last_name}
                                        <button
                                          type="button"
                                          aria-label={`Remove ${f.follower.first_name} ${f.follower.last_name}`}
                                          className="ml-2 text-primary-500 hover:text-red-500 focus:outline-none"
                                          onClick={() => setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id))}
                                        >
                                          &times;
                                        </button>
                                      </span>
                                    ))}
                                </div>
                                {/* Clickable followers list */}
                                <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-300 rounded-lg p-2 bg-gray-50">
                                  {(followers ?? []).map(f => {
                                    const isSelected = allowedFollowers.includes(f.follower.id);
                                    return (
                                      <button
                                        key={f.follower.id}
                                        type="button"
                                        className={`w-full flex items-center space-x-3 p-2 rounded-lg transition-all ${
                                          isSelected 
                                            ? 'bg-primary-100 border border-primary-300 text-primary-700' 
                                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'
                                        }`}
                                        onClick={() => {
                                          if (isSelected) {
                                            setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id));
                                          } else {
                                            setAllowedFollowers([...allowedFollowers, f.follower.id]);
                                          }
                                        }}
                                      >
                                        {f.follower.avatar_path ? (
                                          <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-8 h-8 rounded-full" />
                                        ) : (
                                          <span className="w-8 h-8 rounded-full bg-primary-300 flex items-center justify-center">
                                            <User className="h-4 w-4 text-white" />
                                          </span>
                                        )}
                                        <span className="flex-1 text-left font-medium">
                                          {f.follower.first_name} {f.follower.last_name}
                                        </span>
                                        {isSelected && (
                                          <span className="text-primary-600 text-sm">✓ Selected</span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="text-xs text-gray-500 mt-1">Click on a follower to select/deselect them for this private post.</div>
                              </div>
                          )}
                        </div>
                      )}
                      </div>
                    </div>
                    {/* Image preview */}
                    {postImage && (
                      <div className="mb-3">
                        <img
                          src={URL.createObjectURL(postImage)}
                          alt="Preview"
                          className="max-w-xs max-h-60 rounded border shadow"
                        />
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="btn btn-primary bg-gradient-to-r from-primary-500 to-primary-700 text-white font-semibold px-6 py-2 rounded-lg shadow hover:from-primary-600 hover:to-primary-800 focus:outline-none focus:ring-2 focus:ring-primary-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={submitting || (!postContent && !postImage)}
                      >
                        {submitting ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                  </form>
                </div>
                {/* Divider */}
                <div className="border-t border-gray-200 my-6"></div>
                {/* Posts Feed */}
                {feedLoading ? (
                  <div className="text-center text-gray-500">Loading posts...</div>
                ) : (posts ?? []).length === 0 ? (
                  <div className="text-center text-gray-500">No posts yet.</div>
                ) : (
                  (posts ?? []).map(post => (
                    <div key={post.id} className="card p-6 mb-4">
                      <div className="block" style={{ textDecoration: 'none', color: 'inherit' }}>
                        <div className="flex items-center space-x-3 mb-4">
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
                            {post.user && post.user.avatar_path ? (
                              <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
                            ) : (
                              <User className="h-5 w-5 text-gray-600" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-900">{post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}</h4>
                            <p className="text-sm text-gray-500">{new Date(post.created_at).toLocaleString()}</p>
                          </div>
                        </div>
                        <p className="text-gray-800 mb-2">{post.content}</p>
                        {post.image_path && (
                          <img src={`http://localhost:8080${post.image_path}`} alt="Post" className="max-w-full rounded mb-2" />
                        )}
                        <div className="text-xs text-gray-400">Privacy: {post.privacy}</div>
                      </div>
                      <div className="flex justify-end mt-2">
                        <button 
                          onClick={() => router.push(`/posts/${post.id}`)}
                          className="flex items-center space-x-1 text-blue-500 hover:underline"
                        >
                          <MessageCircle className="h-5 w-5" />
                          <span>Comment{post.comment_count === 1 ? '' : 's'} ({post.comment_count ?? 0})</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </main>
      {chatState.isOpen && (
        <div className="fixed bottom-0 right-0 w-full md:w-[540px] h-[560px] bg-white shadow-lg rounded-t-lg border border-gray-200 flex flex-col z-50">
          <div className="flex justify-between items-center p-3 border-b bg-gray-50">
            <h3 className="font-medium">
              {chatState.recipient 
                ? `Chat with ${chatState.recipient.name}`
                : chatState.chatType === 'group' && chatState.selectedGroupId
                ? `Group Chat`
                : 'Messages'}
            </h3>
            <div className="flex space-x-2">
              {chatState.recipient && (
                <button
                  onClick={() => setChatState(prev => ({
                    ...prev,
                    recipient: null,
                    showUserList: true
                  }))}
                  className="text-gray-500 hover:text-gray-700"
                  aria-label="Back to conversations"
                >
                  <Users className="h-5 w-5" />
                </button>
              )}
              {chatState.selectedGroupId && (
                <button
                  onClick={() => setChatState(prev => ({
                    ...prev,
                    selectedGroupId: undefined,
                    showUserList: true
                  }))}
                  className="text-gray-500 hover:text-gray-700"
                  aria-label="Back to group chats"
                >
                  <Users className="h-5 w-5" />
                </button>
              )}
              <button
                onClick={() => setChatState(prev => ({
                  ...prev,
                  isOpen: false
                }))}
                className="text-gray-500 hover:text-gray-700"
                aria-label="Close chat"
              >
                ×
              </button>
            </div>
          </div>
          
          {/* Chat Type Tabs */}
          {!chatState.recipient && !chatState.selectedGroupId && (
            <div className="flex border-b bg-gray-50">
              <button
                onClick={() => setChatState(prev => ({ ...prev, chatType: 'private' }))}
                className={`flex-1 py-2 px-4 text-sm font-medium ${
                  chatState.chatType === 'private'
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-white'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Private Chat
              </button>
              <button
                onClick={() => setChatState(prev => ({ ...prev, chatType: 'group' }))}
                className={`flex-1 py-2 px-4 text-sm font-medium ${
                  chatState.chatType === 'group'
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-white'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Group Chat
              </button>
            </div>
          )}
          
          <div className="flex-1 overflow-hidden flex">
            {chatState.showUserList && (
              <div className="w-full md:w-1/3 border-r">
                {chatState.chatType === 'private' ? (
                  <div className="p-4">
                    <h4 className="font-medium text-gray-900 mb-3">Direct Messages</h4>
                    <div className="space-y-2">
                      {orderedEligibleUsers.map((user) => {
                        const unreadCount = unreadCounts.private[user.id] || 0;
                        return (
                          <button
                            key={user.id}
                            onClick={() => {
                              setChatState({
                                isOpen: true,
                                recipient: user,
                                showUserList: false,
                                chatType: 'private'
                              });
                              handleMessageActivity(user.id);
                            }}
                            className="w-full flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 text-left relative"
                          >
                            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
                              {user.avatar ? (
                                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-sm font-medium text-gray-600">
                                  {user.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="flex-1">
                              <h5 className="font-medium text-gray-900">{user.name}</h5>
                              <p className="text-sm text-gray-500">
                                {user.followsYou && user.youFollow ? 'Mutual' : 
                                 user.followsYou ? 'Follower' : 
                                 user.youFollow ? 'Following' : 'Connected'}
                              </p>
                            </div>
                            {unreadCount > 0 && (
                              <span className="bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                                {unreadCount > 99 ? '99+' : unreadCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {orderedEligibleUsers.length === 0 && (
                        <div className="text-center text-gray-500 py-8">
                          <p className="mb-2">No conversations yet</p>
                          <p className="text-sm">Start following people to chat with them!</p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4">
                    <h4 className="font-medium text-gray-900 mb-3">Your Group Chats</h4>
                    {sortedUserGroups.length === 0 ? (
                      <div className="text-center text-gray-500 py-8">
                        <p className="mb-2">No group chats yet</p>
                        <p className="text-sm">Join a group to start chatting!</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sortedUserGroups.map((group) => {
                          const unreadCount = unreadCounts.groups[group.id] || 0;
                          return (
                            <button
                              key={group.id}
                              onClick={() => {
                                setChatState({
                                  isOpen: true,
                                  recipient: null,
                                  showUserList: false,
                                  chatType: 'group',
                                  selectedGroupId: group.id
                                });
                                clearGroupUnreadCount(group.id);
                              }}
                              className="w-full flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 text-left relative"
                            >
                              <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
                                <Users className="h-5 w-5 text-white" />
                              </div>
                              <div className="flex-1">
                                <h5 className="font-medium text-gray-900">{group.name}</h5>
                                <p className="text-sm text-gray-500">{group.member_count} members</p>
                              </div>
                              {unreadCount > 0 && (
                                <span className="bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                                  {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            
            <div className={`${chatState.showUserList ? 'hidden md:block md:w-2/3' : 'w-full'}`}>
              {chatState.recipient && user ? (
                <Chat
                  currentUser={{
                    id: user.id,
                    name: `${user.first_name} ${user.last_name}`,
                    avatar: getAvatarUrl(user.avatar_path)
                  }}
                  recipient={chatState.recipient}
                  onClose={() => setChatState(prev => ({
                    ...prev,
                    showUserList: true,
                    recipient: null
                  }))}
                  onMessageActivity={handleMessageActivity}
                />
              ) : chatState.selectedGroupId ? (
                <GroupChat
                  currentUser={{
                    id: user.id,
                    name: `${user.first_name} ${user.last_name}`,
                    avatar: getAvatarUrl(user.avatar_path)
                  }}
                  groupId={chatState.selectedGroupId}
                  groupName={userGroups.find(g => g.id === chatState.selectedGroupId)?.name || 'Group Chat'}
                  onClose={() => setChatState(prev => ({
                    ...prev,
                    showUserList: true,
                    selectedGroupId: undefined
                  }))}
                  onMessageActivity={clearGroupUnreadCount}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  <div className="text-center p-4">
                    <MessageCircle className="h-8 w-8 mx-auto mb-2" />
                    <p>Select a {chatState.chatType === 'group' ? 'group chat' : 'conversation'}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return <DashboardContent />;
}