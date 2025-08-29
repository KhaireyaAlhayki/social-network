"use client";
import React from "react";
import { Calendar, Lock, MessageCircle, Users } from "lucide-react";
import { useRouter } from "next/navigation";

export default function Sidebar({
  isMember,
  groupId,
  onOpenGroupChat,
  onSetActiveTab,
}: {
  isMember: boolean;
  groupId: string;
  onOpenGroupChat?: (groupId: string) => void;
  onSetActiveTab: (tab: 'posts' | 'members' | 'events') => void;
}) {
  const router = useRouter();
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
        <div className="space-y-3">
          {isMember ? (
            <>
              <button
                onClick={() => {
                  if (onOpenGroupChat) {
                    onOpenGroupChat(groupId);
                  } else {
                    router.push(`/groups/${groupId}/chat`);
                  }
                }}
                className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
              >
                <MessageCircle className="w-5 h-5" />
                Group Chat
              </button>
              <button
                onClick={() => onSetActiveTab('events')}
                className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
              >
                <Calendar className="w-5 h-5" />
                Events
              </button>
              <button
                onClick={() => onSetActiveTab('members')}
                className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
              >
                <Users className="w-5 h-5" />
                View All Members
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onSetActiveTab('members')}
                className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
              >
                <Users className="w-5 h-5" />
                View Members
              </button>
              <div className="p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                  <Lock className="w-4 h-4" />
                  <span>Members Only</span>
                </div>
                <div className="space-y-1 text-sm text-gray-400">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                    <span>Group Chat</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    <span>Events</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
