"use client";
import React from "react";
import { Users } from "lucide-react";

export default function AvatarUpdateModal({
  open,
  onClose,
  avatarPreview,
  groupAvatarUrl,
  onFileChange,
  onUpdate,
  canUpdate,
  updating,
}: {
  open: boolean;
  onClose: () => void;
  avatarPreview: string | null;
  groupAvatarUrl?: string;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUpdate: () => void;
  canUpdate: boolean;
  updating: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Update Group Avatar</h3>

        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Avatar preview"
                  className="w-24 h-24 rounded-lg object-cover"
                />
              ) : groupAvatarUrl ? (
                <img
                  src={groupAvatarUrl}
                  alt="Current avatar"
                  className="w-24 h-24 rounded-lg object-cover"
                />
              ) : (
                <Users className="w-12 h-12 text-gray-400" />
              )}
            </div>
          </div>

          <div>
            <div>
              <label htmlFor="avatar-upload" className="block text-sm font-medium text-gray-700 mb-2">
                Choose new avatar
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={onFileChange}
                aria-label="Choose a new avatar image"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">Max size: 10MB</p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onUpdate}
              disabled={!canUpdate || updating}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {updating ? 'Updating...' : 'Update Avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
