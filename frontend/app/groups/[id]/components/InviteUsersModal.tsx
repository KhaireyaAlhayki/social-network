"use client";
import React from "react";
import UserListItem from "@/components/UserListItem";
import { User } from "lucide-react";

interface SimpleUser {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
}

export default function InviteUsersModal({
  open,
  onClose,
  searchQuery,
  onSearchChange,
  searchResults,
  onSelectUser,
  selectedUsers,
  onRemoveUser,
  onInvite,
  inviting,
  getAvatarUrl,
}: {
  open: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchResults: SimpleUser[];
  onSelectUser: (user: SimpleUser) => void;
  selectedUsers: SimpleUser[];
  onRemoveUser: (userId: string) => void;
  onInvite: () => void;
  inviting: boolean;
  getAvatarUrl: (path?: string | null) => string | undefined;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Invite Users to Group</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search users
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Type to search users..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto">
              {searchResults.map((user) => (
                <UserListItem
                  key={user.id}
                  user={user as any}
                  onClick={() => onSelectUser(user)}
                  className="w-full p-3 text-left border-b border-gray-100 last:border-b-0"
                />
              ))}
            </div>
          )}

          {/* Selected Users */}
          {selectedUsers.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Selected users ({selectedUsers.length})
              </label>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {selectedUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 bg-blue-50 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                        {user.avatar_path ? (
                          <img
                            src={getAvatarUrl(user.avatar_path)}
                            alt={`${user.first_name} ${user.last_name}`}
                            className="w-6 h-6 rounded-full object-cover"
                          />
                        ) : (
                          <User className="w-3 h-3 text-gray-500" />
                        )}
                      </div>
                      <span className="text-sm font-medium text-gray-900">
                        {user.first_name} {user.last_name}
                      </span>
                    </div>
                    <button
                      onClick={() => onRemoveUser(user.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onInvite}
              disabled={selectedUsers.length === 0 || inviting}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {inviting ? 'Inviting...' : `Invite ${selectedUsers.length} User${selectedUsers.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
