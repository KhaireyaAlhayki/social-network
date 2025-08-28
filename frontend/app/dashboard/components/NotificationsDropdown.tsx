"use client";
import { Bell } from "lucide-react";
import React from "react";
import type { NotificationItem } from "../types";

interface NotificationsDropdownProps {
  show: boolean;
  setShow: (v: boolean) => void;
  dropdownRef: React.RefObject<HTMLDivElement>;
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onNotificationClick: (n: NotificationItem) => void;
}

const NotificationsDropdown: React.FC<NotificationsDropdownProps> = ({
  show,
  setShow,
  dropdownRef,
  notifications,
  unreadCount,
  onMarkAllRead,
  onNotificationClick,
}) => {
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setShow(!show)}
        className={`p-3 relative rounded-xl transition-all duration-300 group ${
          show
            ? "text-primary-600 bg-gradient-to-r from-primary-50/90 to-secondary-50/90 shadow-soft"
            : "text-neutral-600 hover:text-primary-600 hover:bg-gradient-to-r hover:from-primary-50/70 hover:to-secondary-50/70 hover:shadow-soft"
        }`}
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-gradient-to-r from-error-500 to-error-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium animate-bounce-gentle shadow-glow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {show && (
        <div className="absolute right-0 mt-64 w-80 card card-creative border-0 shadow-glow-lg z-50 max-h-96 overflow-hidden animate-slide-down relative">
          {/* Background pattern inside the dropdown */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-xl"></div>
          <div className="absolute bottom-0 left-0 w-20 h-20 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-xl"></div>
          
          <div className="p-4 border-b border-neutral-200/50 relative z-10">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-neutral-800 flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary-500" />
                Notifications
              </h3>
              {unreadCount > 0 && (
                <button
                  onClick={onMarkAllRead}
                  className="text-sm text-primary-600 hover:text-primary-800 font-medium hover:bg-primary-50/50 px-2 py-1 rounded-lg transition-all duration-300 hover:scale-105"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto relative z-10">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-neutral-500">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-3 shadow-soft">
                  <Bell className="w-8 h-8 text-neutral-400" />
                </div>
                <p className="font-medium">No notifications yet</p>
                <p className="text-sm">We'll notify you when something happens!</p>
              </div>
            ) : (
              notifications.map((notification, index) => (
                <button
                  key={notification.id}
                  onClick={() => onNotificationClick(notification)}
                  className={`w-full text-left p-4 border-b border-neutral-200/50 hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 transition-all duration-300 group ${
                    notification.is_read ? "opacity-80" : ""
                  }`}
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 pr-1">
                      <p className="text-sm font-medium text-neutral-900 group-hover:text-primary-700 transition-colors duration-300">
                        {notification.title || "Notification"}
                      </p>
                      {notification.content && (
                        <p className="text-sm text-neutral-600 mt-1 group-hover:text-neutral-700 transition-colors duration-300">
                          {notification.content}
                        </p>
                      )}
                    </div>
                    {!notification.is_read && (
                      <span className="w-2 h-2 rounded-full bg-gradient-to-r from-primary-500 to-secondary-500 mt-2 animate-pulse-gentle" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsDropdown;
