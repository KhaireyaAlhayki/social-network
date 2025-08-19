"use client";
import React from "react";

type Tab = "all" | "my-groups" | "invitations";

export default function GroupsTabs({
  activeTab,
  onSelect,
}: {
  activeTab: Tab;
  onSelect: (tab: Tab) => void;
}) {
  return (
    <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-8 w-fit">
      <button
        onClick={() => onSelect("all")}
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === "all" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
        }`}
      >
        All Groups
      </button>
      <button
        onClick={() => onSelect("my-groups")}
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === "my-groups" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
        }`}
      >
        My Groups
      </button>
      <button
        onClick={() => onSelect("invitations")}
        data-tab="invitations"
        className={`px-6 py-2 rounded-md transition-colors ${
          activeTab === "invitations" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
        }`}
      >
        Group Invitations
      </button>
    </div>
  );
}
