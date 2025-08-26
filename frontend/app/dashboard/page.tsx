'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';

import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useWebSocket } from '../../lib/useWebSocket';
import ChatDrawer from './components/ChatDrawer';
import DashboardHeader from './components/DashboardHeader';
import DashboardTabs from './components/DashboardTabs';
import LoadingSpinner from './components/LoadingSpinner';
import DashboardMainContent from './components/DashboardMainContent';
import { useNotifications } from './hooks/useNotifications';
import { useChatState } from './hooks/useChatState';
import { usePosts } from './hooks/usePosts';
import { useAuth } from '@/contexts/AuthContext';
import { getAvatarUrl } from '../../lib/utils/avatar';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useDashboardNav } from './hooks/useDashboardNav';
import { useGroupUrlHandler } from './hooks/useGroupUrlHandler';

type User = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
  nickname?: string;
  about_me?: string;
};

interface Follower {
  id: string;
  follower: User;
}

function DashboardPage() {
  // All hooks at the top
  const { send, lastMessage, userStatus, isConnected } = useWebSocket();
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');

  // Update connection status based on WebSocket state
  useEffect(() => {
    setConnectionStatus(isConnected ? 'connected' : 'connecting');
  }, [isConnected]);
  
  const [selectedUserProfileId, setSelectedUserProfileId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user, loading, logout } = useAuth();
  const currentUser = user as User | null;
  const { selectedPage, setSelectedPage, goHome, goPeople, goGroups, goProfile } = useDashboardNav();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      // Show loading state
      const toastId = toast.loading('Logging out...');
      
      // Clear WebSocket connection and other cleanup
      await logout();
      
      // Show success message
      toast.success('Successfully logged out', { id: toastId });
      
      // Redirect to login
      router.push('/login');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to log out. Please try again.');
    }
  };

  // Chat state (extracted to hook)
  const {
    chatState,
    setChatState,
    orderedEligibleUsers,
    unreadCounts,
    userGroups,
    sortedUserGroups,
    totalUnreadCount,
    handleMessageActivity,
    clearGroupUnreadCount,
    handleOpenGroupChat,
    fetchUserGroups,
    updateEligibleUsers,
    recordGroupActivity,
  } = useChatState({ user, lastMessage });

  // Navigation and URL sync handled in useDashboardNav

  // Header action handlers
  const handleToggleChat = () => {
    setChatState(prev => ({
      ...prev,
      isOpen: !prev.isOpen,
      // when opening, default to showing the user list
      showUserList: prev.isOpen ? prev.showUserList : true,
    }));
  };

  const handleOpenProfile = () => {
    goProfile();
  };

  // Notification navigation handled via useNotifications()
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const {
    posts,
    setPosts,
    feedLoading,
    postContent,
    setPostContent,
    postImage,
    setPostImage,
    privacy,
    setPrivacy,
    followers,
    allowedFollowers,
    setAllowedFollowers,
    fetchingFollowers,
    fileInputRef,
    submitting,
    fetchPosts,
    handleSubmit,
  } = usePosts({ user, lastMessage });
  const {
    notifications,
    showNotifications,
    setShowNotifications,
    unreadNotificationCount,
    setUnreadNotificationCount,
    notificationDropdownRef,
    fetchNotifications,
    setNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    handleNotificationClick,
  } = useNotifications({
    onSetPage: setSelectedPage,
    onSetSelectedGroupId: setSelectedGroupId,
    onSetSelectedUserProfileId: setSelectedUserProfileId,
    lastMessage,
    user,
  });

  // updateEligibleUsers now provided by useChatState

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

  // new_post handling is inside usePosts

  // Handle URL parameters for group selection via hook
  useGroupUrlHandler({ userGroups, setSelectedGroupId, setSelectedPage });

  // Chat persistence is handled in useChatState

  // followers fetching handled in usePosts

  // Eligible users and groups fetching handled in useChatState

  // Initial fetch of eligible users handled in useChatState

  // eligible_users_update handled in useChatState


  // Auto-refresh posts every 10 seconds for smooth updates
  // Posts will be loaded when the component mounts and when the user manually refreshes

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
        // User data is automatically refreshed by the AuthProvider
      }
    }, 60000); // 60 seconds
    return () => clearInterval(interval);
  }, [user]);

  // followers fetching handled in usePosts

  // fetchPosts provided by usePosts
  // fetchNotifications/mark* provided by useNotifications()
  // handleSubmit provided by usePosts

  // getAvatarUrl imported from shared util

  // Chat handlers provided by useChatState

  // Ordered users and sorted groups provided by useChatState

  if (loading || !currentUser) {
    return <LoadingSpinner />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-white to-primary-50/30">
      <DashboardHeader
        user={currentUser}
        getAvatarUrl={getAvatarUrl}
        totalUnreadCount={totalUnreadCount}
        isChatOpen={chatState.isOpen}
        onToggleChat={handleToggleChat}
        onOpenProfile={handleOpenProfile}
        onLogout={handleLogout}
        notifications={notifications}
        unreadNotificationCount={unreadNotificationCount}
        showNotifications={showNotifications}
        setShowNotifications={setShowNotifications}
        notificationDropdownRef={notificationDropdownRef}
        onMarkAllNotificationsAsRead={markAllNotificationsAsRead}
        onNotificationClick={handleNotificationClick}
      />

      <DashboardTabs
        selected={selectedPage === 'user_profile' ? 'home' : selectedPage}
        onSelectHome={goHome}
        onSelectPeople={goPeople}
        onSelectGroups={goGroups}
        onSelectProfile={goProfile}
      />

      {/* Main Content */}
        <main className="container-custom py-6">
        <DashboardMainContent
          selectedPage={selectedPage}
          selectedUserProfileId={selectedUserProfileId}
          onBackFromUserProfile={() => {
            setSelectedUserProfileId(null);
            setSelectedPage('home');
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/dashboard');
            }
          }}
          groups={{
            selectedGroupId,
            onBack: () => {
              setSelectedGroupId(null);
              setSelectedPage('groups');
              if (typeof window !== 'undefined') {
                window.history.pushState({}, '', '/dashboard/groups');
              }
            },
            onSelectGroup: setSelectedGroupId,
            groupUnreadCounts: unreadCounts.groups,
            onOpenGroupChat: handleOpenGroupChat,
          }}
          home={{
            user: currentUser,
            posts,
            setPosts,
            feedLoading,
            postContent,
            setPostContent,
            postImage,
            setPostImage,
            privacy,
            setPrivacy,
            followers,
            allowedFollowers,
            setAllowedFollowers,
            fetchingFollowers,
            fileInputRef,
            submitting,
            handleSubmit,
            getAvatarUrl,
            onGoToPeople: goPeople,
          }}
        />
      </main>
      <ChatDrawer
        chatState={chatState}
        setChatState={setChatState}
        orderedEligibleUsers={orderedEligibleUsers}
        unreadCounts={unreadCounts}
        user={currentUser}
        userGroups={userGroups}
        getAvatarUrl={getAvatarUrl}
        handleMessageActivity={handleMessageActivity}
        clearGroupUnreadCount={clearGroupUnreadCount}
        recordGroupActivity={recordGroupActivity}
        sortedUserGroups={sortedUserGroups}
      />
    </div>
  );
}

export default function DashboardPageWrapper() {
  return (
    <ProtectedRoute>
      <DashboardPage />
    </ProtectedRoute>
  );
}