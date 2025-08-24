"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Bell, LogOut, MessageCircle, User as UserIcon, Sparkles, Heart, Star } from "lucide-react";
import React from "react";
import NotificationsDropdown from "./NotificationsDropdown";
import { NotificationItem } from "../types";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
}

interface DashboardHeaderProps {
  user: User;
  getAvatarUrl: (avatarPath?: string) => string | undefined;
  totalUnreadCount: number;
  // Chat
  isChatOpen: boolean;
  onToggleChat: () => void;
  // Profile
  onOpenProfile: () => void;
  // Logout
  onLogout: () => void;
  // Notifications
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  showNotifications: boolean;
  setShowNotifications: (v: boolean) => void;
  notificationDropdownRef: React.RefObject<HTMLDivElement>;
  onMarkAllNotificationsAsRead: () => void;
  onNotificationClick: (n: NotificationItem) => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  user,
  getAvatarUrl,
  totalUnreadCount,
  isChatOpen,
  onToggleChat,
  onOpenProfile,
  onLogout,
  notifications,
  unreadNotificationCount,
  showNotifications,
  setShowNotifications,
  notificationDropdownRef,
  onMarkAllNotificationsAsRead,
  onNotificationClick,
}) => {
  const router = useRouter();
  useEffect(() => {
    router.prefetch("/");
  }, [router]);

  return (
    <>
    <header className="backdrop-blur-custom border-b border-neutral-200/50 fixed top-0 inset-x-0 z-50 bg-white/80 shadow-soft">
      <div className="container-custom">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <Link href="/" prefetch className="flex items-center space-x-3 group" aria-label="Go to Home">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-xl shadow-glow flex items-center justify-center group-hover:scale-110 transition-all duration-300 group-hover:shadow-glow-lg">
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                </div>
              </div>
              <h1 className="gradient-text font-display font-bold text-xl group-hover:scale-105 transition-transform duration-300">Social</h1>
            </Link>
          </div>

          <div className="flex items-center space-x-4">
            <NotificationsDropdown
              show={showNotifications}
              setShow={setShowNotifications}
              dropdownRef={notificationDropdownRef}
              notifications={notifications}
              unreadCount={unreadNotificationCount}
              onMarkAllRead={onMarkAllNotificationsAsRead}
              onNotificationClick={onNotificationClick}
            />

            <button
              onClick={onToggleChat}
              className={`p-3 relative rounded-xl transition-all duration-300 group ${
                isChatOpen
                  ? "text-primary-600 bg-gradient-to-r from-primary-50/90 to-secondary-50/90 shadow-soft"
                  : "text-neutral-600 hover:text-primary-600 hover:bg-gradient-to-r hover:from-primary-50/70 hover:to-secondary-50/70 hover:shadow-soft"
              }`}
              title="Messages"
              aria-label="Messages"
            >
              <MessageCircle className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
              {totalUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-gradient-to-r from-primary-500 to-secondary-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium animate-bounce-gentle shadow-glow">
                  {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
                </span>
              )}
            </button>

            <div className="flex items-center space-x-3">
              <div
                className="flex items-center space-x-3 p-2 rounded-xl hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 transition-all duration-300 cursor-pointer group hover:shadow-soft"
                onClick={onOpenProfile}
              >
                {user.avatar_path ? (
                  <img
                    src={getAvatarUrl(user.avatar_path)}
                    alt={`${user.first_name} ${user.last_name}`}
                    className="avatar avatar-md hover-lift hover:scale-105 transition-all duration-300"
                  />
                ) : (
                  <div className="avatar avatar-md bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center hover-lift hover:scale-105 transition-all duration-300 shadow-glow">
                    <UserIcon className="h-6 w-6 text-white" />
                  </div>
                )}
                <span className="text-sm font-medium text-neutral-700 hidden md:block group-hover:text-primary-600 transition-colors duration-300">
                  {user.first_name} {user.last_name}
                </span>
              </div>

              <button
                onClick={onLogout}
                className="p-2 text-neutral-500 hover:text-error-600 hover:bg-gradient-to-r hover:from-error-50/70 hover:to-error-100/70 rounded-xl transition-all duration-300 hover:shadow-soft group"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="h-5 w-5 group-hover:scale-110 group-hover:rotate-12 transition-all duration-300" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
    {/* Spacer to offset the fixed header height */}
    <div className="h-16" aria-hidden="true" />
    </>
  );
};

export default DashboardHeader;
