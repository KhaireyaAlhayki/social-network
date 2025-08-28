"use client";

import { Users, MessageCircle, Sparkles, Heart, Star, Zap, Shield } from "lucide-react";
import Chat from "../../chat/chat";
import GroupChat from "../../chat/groupChat";
import type { User as ChatUser } from "../../../lib/fetchEligibleUsers";

export interface ChatState {
  isOpen: boolean;
  recipient: ChatUser | null;
  showUserList: boolean;
  chatType: "private" | "group";
  selectedGroupId?: string;
}

interface ChatDrawerProps {
  chatState: ChatState;
  setChatState: React.Dispatch<React.SetStateAction<ChatState>>;
  orderedEligibleUsers: ChatUser[];
  unreadCounts: { private: Record<string, number>; groups: Record<string, number> };
  user: { id: string; first_name: string; last_name: string; avatar_path?: string };
  userGroups: Array<{ id: string; name: string; member_count?: number; avatar_path?: string }>;
  getAvatarUrl: (p?: string) => string | undefined;
  handleMessageActivity: (userId: string) => void;
  clearGroupUnreadCount: (groupId: string) => void;
  recordGroupActivity: (groupId: string, timestamp?: string | number) => void;
  sortedUserGroups: Array<{ id: string; name: string; member_count?: number; avatar_path?: string }>;
}

export default function ChatDrawer({
  chatState,
  setChatState,
  orderedEligibleUsers,
  unreadCounts,
  user,
  userGroups,
  getAvatarUrl,
  handleMessageActivity,
  clearGroupUnreadCount,
  recordGroupActivity,
  sortedUserGroups,
}: ChatDrawerProps) {
  if (!chatState.isOpen) return null;
  // Sum totals for tab-level badges
  const privateUnreadTotal = Object.values(unreadCounts.private || {}).reduce((sum, c) => sum + (c || 0), 0);
  const groupUnreadTotal = Object.values(unreadCounts.groups || {}).reduce((sum, c) => sum + (c || 0), 0);
  return (
    <div className="fixed bottom-0 right-0 w-full md:w-[540px] h-[560px] bg-white shadow-glow-lg rounded-t-2xl border border-neutral-200/50 flex flex-col z-50 backdrop-blur-sm">
      <div className="flex justify-between items-center p-4 border-b border-neutral-200/50 bg-gradient-to-r from-primary-50/80 to-secondary-50/80 rounded-t-2xl">
        <h3 className="font-medium text-base text-neutral-800 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-primary-500" />
          {chatState.recipient
            ? `Chat with ${chatState.recipient.name}`
            : chatState.chatType === "group" && chatState.selectedGroupId
            ? `Group Chat`
            : "Messages"}
        </h3>
        <div className="flex space-x-2">
          {chatState.recipient && (
            <button
              onClick={() =>
                setChatState((prev) => ({ ...prev, recipient: null, showUserList: true }))
              }
              className="text-neutral-500 hover:text-primary-600 hover:bg-primary-50/50 p-2 rounded-lg transition-all duration-300 hover:scale-110"
              aria-label="Back to conversations"
            >
              <Users className="h-5 w-5" />
            </button>
          )}
          {chatState.selectedGroupId && (
            <button
              onClick={() =>
                setChatState((prev) => ({ ...prev, selectedGroupId: undefined, showUserList: true }))
              }
              className="text-neutral-500 hover:text-primary-600 hover:bg-primary-50/50 p-2 rounded-lg transition-all duration-300 hover:scale-110"
              aria-label="Back to group chats"
            >
              <Users className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={() => setChatState((prev) => ({ ...prev, isOpen: false }))}
            className="text-neutral-500 hover:text-error-600 hover:bg-error-50/50 p-2 rounded-lg transition-all duration-300 hover:scale-110"
            aria-label="Close chat"
          >
            ×
          </button>
        </div>
      </div>

      {!chatState.recipient && !chatState.selectedGroupId && (
        <div className="flex border-b border-neutral-200/50 bg-gradient-to-r from-neutral-50/80 to-neutral-100/80">
          <button
            onClick={() => setChatState((prev) => ({ ...prev, chatType: "private" }))}
            className={`flex-1 py-3 px-4 text-sm font-medium transition-all duration-300 ${
              chatState.chatType === "private"
                ? "text-primary-600 border-b-2 border-primary-500 bg-white shadow-soft rounded-t-lg"
                : "text-neutral-500 hover:text-primary-600 hover:bg-primary-50/50"
            }`}
          >
            <span className="flex items-center gap-2 justify-center">
              <Heart className="w-4 h-4" />
              Private Chat
              {privateUnreadTotal > 0 && (
                <span className="ml-2 bg-gradient-to-r from-primary-500 to-secondary-500 text-white text-[10px] rounded-full h-4 min-w-4 px-1 flex items-center justify-center font-medium shadow-glow">
                  {privateUnreadTotal > 99 ? "99+" : privateUnreadTotal}
                </span>
              )}
            </span>
          </button>
          <button
            onClick={() => setChatState((prev) => ({ ...prev, chatType: "group" }))}
            className={`flex-1 py-3 px-4 text-sm font-medium transition-all duration-300 ${
              chatState.chatType === "group"
                ? "text-secondary-600 border-b-2 border-secondary-500 bg-white shadow-soft rounded-t-lg"
                : "text-neutral-500 hover:text-secondary-600 hover:bg-secondary-50/50"
            }`}
          >
            <span className="flex items-center gap-2 justify-center">
              <Users className="w-4 h-4" />
              Group Chat
              {groupUnreadTotal > 0 && (
                <span className="ml-2 bg-gradient-to-r from-secondary-500 to-primary-500 text-white text-[10px] rounded-full h-4 min-w-4 px-1 flex items-center justify-center font-medium shadow-glow">
                  {groupUnreadTotal > 99 ? "99+" : groupUnreadTotal}
                </span>
              )}
            </span>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-hidden flex">
        {chatState.showUserList && (
          <div className="w-full md:w-1/3 border-r border-neutral-200/50">
            {chatState.chatType === "private" ? (
              <div className="p-4">
                <h4 className="font-medium text-neutral-900 mb-4 text-sm flex items-center gap-2">
                  <Heart className="w-4 h-4 text-primary-500" />
                  Direct Messages
                </h4>
                <div className="space-y-2">
                  {orderedEligibleUsers.map((u, index) => {
                    const unreadCount = unreadCounts.private[u.id] || 0;
                    return (
                      <button
                        key={u.id}
                        onClick={() => {
                          setChatState({ isOpen: true, recipient: u, showUserList: false, chatType: "private" });
                          handleMessageActivity(u.id);
                        }}
                        className="w-full flex items-center space-x-3 p-3 rounded-xl hover:bg-gradient-to-r hover:from-primary-50/70 hover:to-secondary-50/70 text-left relative transition-all duration-300 hover:shadow-soft group"
                        style={{ animationDelay: `${index * 0.05}s` }}
                      >
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neutral-300 to-neutral-400 flex items-center justify-center overflow-hidden shadow-soft group-hover:shadow-glow transition-all duration-300 flex-shrink-0">
                          {u.avatar ? (
                            <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-sm font-medium text-neutral-600">
                              {u.name.split(" ").map((n) => n[0]).join("").toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h5 className="font-medium text-neutral-900 text-sm group-hover:text-primary-700 transition-colors duration-300 truncate">{u.name}</h5>
                          <p className="text-xs text-neutral-500 group-hover:text-neutral-600 transition-colors duration-300 truncate">
                            {u.followsYou && u.youFollow
                              ? "Mutual"
                              : u.followsYou
                              ? "Follower"
                              : u.youFollow
                              ? "Following"
                              : "Connected"}
                          </p>
                        </div>
                        {unreadCount > 0 && (
                          <span className="bg-gradient-to-r from-primary-500 to-secondary-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium shadow-glow animate-bounce-gentle">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {orderedEligibleUsers.length === 0 && (
                    <div className="text-center text-neutral-500 py-8">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-3 shadow-soft">
                        <MessageCircle className="h-8 w-8 text-neutral-400" />
                      </div>
                      <p className="mb-2 text-sm">No conversations yet</p>
                      <p className="text-xs">Start following people to chat with them!</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4">
                <h4 className="font-medium text-neutral-900 mb-4 text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-secondary-500" />
                  Your Group Chats
                </h4>
                {sortedUserGroups.length === 0 ? (
                  <div className="text-center text-neutral-500 py-8">
                    <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-3 shadow-soft">
                      <Users className="h-8 w-8 text-neutral-400" />
                    </div>
                    <p className="mb-2 text-sm">No group chats yet</p>
                    <p className="text-xs">Join a group to start chatting!</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedUserGroups.map((group, index) => {
                      const unreadCount = unreadCounts.groups[group.id] || 0;
                      return (
                        <button
                          key={group.id}
                          onClick={() => {
                            setChatState({
                              isOpen: true,
                              recipient: null,
                              showUserList: false,
                              chatType: "group",
                              selectedGroupId: group.id,
                            });
                            clearGroupUnreadCount(group.id);
                          }}
                          className="w-full flex items-center space-x-3 p-3 rounded-xl hover:bg-gradient-to-r hover:from-secondary-50/70 hover:to-primary-50/70 text-left relative transition-all duration-300 hover:shadow-soft group"
                          style={{ animationDelay: `${index * 0.05}s` }}
                        >
                          <div className="w-10 h-10 rounded-full bg-neutral-200 flex items-center justify-center overflow-hidden shadow-soft group-hover:shadow-glow transition-all duration-300 flex-shrink-0">
                            {group.avatar_path ? (
                              <img
                                src={getAvatarUrl(group.avatar_path)}
                                alt={group.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Users className="h-5 w-5 text-white" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h5 className="font-medium text-neutral-900 text-sm group-hover:text-secondary-700 transition-colors duration-300 truncate">{group.name}</h5>
                            <p className="text-xs text-neutral-500 group-hover:text-neutral-600 transition-colors duration-300 truncate">{group.member_count} members</p>
                          </div>
                          {unreadCount > 0 && (
                            <span className="bg-gradient-to-r from-secondary-500 to-primary-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium shadow-glow animate-bounce-gentle">
                              {unreadCount > 99 ? "99+" : unreadCount}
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

        <div className={`${chatState.showUserList ? "hidden md:block md:w-2/3" : "w-full"}`}>
          {chatState.recipient && user ? (
            <Chat
              currentUser={{ id: user.id, name: `${user.first_name} ${user.last_name}`, avatar: getAvatarUrl(user.avatar_path) }}
              recipient={chatState.recipient}
              onClose={() => setChatState((prev) => ({ ...prev, showUserList: true, recipient: null }))}
              onMessageActivity={handleMessageActivity}
            />
          ) : chatState.selectedGroupId ? (
            <GroupChat
              currentUser={{ id: user.id, name: `${user.first_name} ${user.last_name}`, avatar: getAvatarUrl(user.avatar_path) }}
              groupId={chatState.selectedGroupId}
              groupName={userGroups.find((g) => g.id === chatState.selectedGroupId)?.name || "Group Chat"}
              groupAvatarPath={userGroups.find((g) => g.id === chatState.selectedGroupId)?.avatar_path}
              onClose={() => setChatState((prev) => ({ ...prev, showUserList: true, selectedGroupId: undefined }))}
              onMessageActivity={(groupId) => {
                // Clear unread and record activity locally to ensure immediate sorting on sender side
                clearGroupUnreadCount(groupId);
                recordGroupActivity(groupId, Date.now());
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-neutral-500">
              <div className="text-center p-4">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-3 shadow-soft">
                  <MessageCircle className="h-8 w-8" />
                </div>
                <p className="text-sm">Select a {chatState.chatType === "group" ? "group chat" : "conversation"}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
