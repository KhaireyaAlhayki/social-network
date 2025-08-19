"use client";
import React from "react";
import { Users } from "lucide-react";

export default function EmptyState({
  activeTab,
  onBrowseAll,
}: {
  activeTab: "all" | "my-groups" | "invitations";
  onBrowseAll: () => void;
}) {
  return (
    <div className="text-center py-12">
      <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
      <h3 className="text-xl font-medium text-gray-900 mb-2">
        {activeTab === "my-groups" ? "No groups joined yet" : "No groups found"}
      </h3>
      <p className="text-gray-600 mb-6">
        {activeTab === "my-groups"
          ? "Join some groups to get started!"
          : "Be the first to create a group in this community."}
      </p>
      {activeTab === "my-groups" && (
        <button onClick={onBrowseAll} className="text-blue-600 hover:text-blue-700 font-medium">
          Browse all groups
        </button>
      )}
    </div>
  );
}
