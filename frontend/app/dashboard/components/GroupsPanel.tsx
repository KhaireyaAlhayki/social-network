"use client";
import React from "react";
import { ArrowLeft, Users, Sparkles } from "lucide-react";
import GroupsPage from "../../groups/page";
import GroupDetailPage from "../../groups/[id]/page";

interface GroupsPanelProps {
  selectedGroupId: string | null;
  onBack: () => void;
  onSelectGroup: (id: string) => void;
  groupUnreadCounts: { [groupId: string]: number };
  onOpenGroupChat: (groupId: string) => void;
}

const GroupsPanel: React.FC<GroupsPanelProps> = ({
  selectedGroupId,
  onBack,
  onSelectGroup,
  groupUnreadCounts,
  onOpenGroupChat,
}) => {
  if (selectedGroupId) {
    return (
      <div className="animate-fade-in">
        <button
          onClick={onBack}
          className="mb-6 flex items-center text-neutral-600 hover:text-primary-600 transition-all duration-300 group hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 px-4 py-2 rounded-xl hover:shadow-soft"
        >
          <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform duration-300" />
          <span className="font-medium group-hover:scale-105 transition-transform duration-300">Back to Groups</span>
        </button>
        <GroupDetailPage 
          groupId={selectedGroupId}
          onOpenGroupChat={onOpenGroupChat}
          unreadCount={groupUnreadCounts[selectedGroupId] || 0}
        />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <GroupsPage onGroupSelect={onSelectGroup} />
    </div>
  );
};

export default GroupsPanel;
