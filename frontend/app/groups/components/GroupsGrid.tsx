"use client";
import React from "react";
import GroupCard from "./GroupCard";
import type { Group } from "../types";

export default function GroupsGrid({
  groups,
  activeTab,
  onView,
  onJoin,
  onCancelJoin,
  onOpenChat,
  onOpenEvents,
}: {
  groups: Group[];
  activeTab: "all" | "my-groups" | "invitations";
  onView: (groupId: string) => void;
  onJoin: (groupId: string) => void;
  onCancelJoin: (groupId: string) => void;
  onOpenChat: (groupId: string) => void;
  onOpenEvents: (groupId: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          activeTab={activeTab}
          onView={onView}
          onJoin={onJoin}
          onCancelJoin={onCancelJoin}
          onOpenChat={onOpenChat}
          onOpenEvents={onOpenEvents}
        />
      ))}
    </div>
  );
}
