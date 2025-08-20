"use client";
import React from "react";

export type GroupTab = 'posts' | 'members' | 'events';

export default function GroupTabs({
  activeTab,
  onSelect,
}: {
  activeTab: GroupTab;
  onSelect: (tab: GroupTab) => void;
}) {
  return (
    <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-8 w-fit">
      <button
        onClick={() => onSelect('posts')}
        data-tab="posts"
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === 'posts' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        Posts
      </button>
      <button
        onClick={() => onSelect('members')}
        data-tab="members"
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === 'members' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        Members
      </button>
      <button
        onClick={() => onSelect('events')}
        data-tab="events"
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === 'events' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        Events
      </button>
    </div>
  );
}
