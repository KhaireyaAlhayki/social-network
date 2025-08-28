"use client";
import React from "react";
import { Users, MessageCircle, Calendar } from "lucide-react";
import type { Group } from "../types";

export default function GroupCard({
  group,
  activeTab,
  onView,
  onJoin,
  onCancelJoin,
  onOpenChat,
  onOpenEvents,
}: {
  group: Group;
  activeTab: "all" | "my-groups" | "invitations";
  onView: (groupId: string) => void;
  onJoin: (groupId: string) => void;
  onCancelJoin: (groupId: string) => void;
  onOpenChat: (groupId: string) => void;
  onOpenEvents: (groupId: string) => void;
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
              {group.avatar_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`http://localhost:8080${group.avatar_path}`}
                  alt={`${group.name} avatar`}
                  className="w-12 h-12 rounded-lg object-cover"
                />
              ) : (
                <Users className="w-6 h-6 text-blue-600" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-gray-900 mb-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{group.name}</h3>
              <p className="text-gray-600 text-sm line-clamp-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{group.description}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center text-sm text-gray-500 mb-4">
          <Users className="w-4 h-4 mr-1" />
          <span>{group.member_count || 0} members</span>
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={() => onView(group.id)}
            className="text-blue-600 hover:text-blue-700 font-medium text-sm"
          >
            View Group
          </button>

          {activeTab === "all" && !group.is_member && (
            group.has_pending_request ? (
              <button
                onClick={() => onCancelJoin(group.id)}
                className="bg-yellow-500 text-white px-4 py-2 rounded-md text-sm hover:bg-yellow-600 transition-colors"
              >
                Pending
              </button>
            ) : (
              <button
                onClick={() => onJoin(group.id)}
                className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition-colors"
              >
                Join
              </button>
            )
          )}

          {group.is_member && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenChat(group.id)}
                className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                title="Group Chat"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => onOpenEvents(group.id)}
                className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                title="Events"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
