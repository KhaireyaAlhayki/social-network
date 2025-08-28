"use client";
import React from "react";
import Link from "next/link";
import { Users, MessageCircle, UserPlus, UserMinus, Clock, Image } from "lucide-react";

interface Group {
  id: string;
  name: string;
  description: string;
  creator_id: string;
  avatar_path?: string;
  created_at: string;
  member_count?: number;
  is_member?: boolean;
  is_creator?: boolean;
  has_pending_request?: boolean;
}

export default function GroupHeader({
  group,
  groupId,
  unreadCount = 0,
  onOpenGroupChat,
  onInviteClick,
  onUpdateAvatarClick,
  onLeaveClick,
  onJoinClick,
}: {
  group: Group;
  groupId: string;
  unreadCount?: number;
  onOpenGroupChat?: (groupId: string) => void;
  onInviteClick: () => void;
  onUpdateAvatarClick: () => void;
  onLeaveClick: () => void;
  onJoinClick: () => void;
}) {
  return (
    <div className="flex items-center gap-4 mb-8">
      <div className="flex items-start gap-4 flex-1 min-w-0">
        <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
          {group.avatar_path ? (
            <img
              src={`http://localhost:8080${group.avatar_path}`}
              alt={`${group.name} avatar`}
              className="w-16 h-16 rounded-lg object-cover"
            />
          ) : (
            <Users className="w-8 h-8 text-blue-600" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-gray-900 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{group.name}</h1>
          <p className="text-gray-600 mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{group.description}</p>
          <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              {group.member_count || 0} members
            </span>
            <span>Created {new Date(group.created_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        {group.is_member ? (
          <>
            {onOpenGroupChat ? (
              <button
                onClick={() => onOpenGroupChat(groupId)}
                className="p-2 text-gray-600 hover:text-blue-600 transition-colors relative"
                title="Group Chat"
              >
                <MessageCircle className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-medium">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            ) : (
              <Link
                href={`/groups/${groupId}/chat`}
                className="p-2 text-gray-600 hover:text-blue-600 transition-colors relative"
                title="Group Chat"
              >
                <MessageCircle className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-medium">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
            )}
            {group.is_member && (
              <button
                onClick={onInviteClick}
                className="p-2 text-gray-600 hover:text-green-600 transition-colors"
                title="Invite Users"
              >
                <UserPlus className="w-5 h-5" />
              </button>
            )}
            {group.is_creator ? (
              <>
                <button
                  onClick={onUpdateAvatarClick}
                  className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                  title="Update Avatar"
                >
                  <Image className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                onClick={onLeaveClick}
                className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
              >
                <UserMinus className="w-4 h-4" />
                Leave Group
              </button>
            )}
          </>
        ) : group.has_pending_request ? (
          <button
            disabled
            className="bg-gray-400 text-white px-6 py-2 rounded-lg cursor-not-allowed flex items-center gap-2"
          >
            <Clock className="w-4 h-4" />
            Pending
          </button>
        ) : (
          <button
            onClick={onJoinClick}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Join Group
          </button>
        )}
      </div>
    </div>
  );
}
