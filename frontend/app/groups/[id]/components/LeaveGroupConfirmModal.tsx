"use client";
import React from "react";

export default function LeaveGroupConfirmModal({
  open,
  groupName,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  groupName: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Leave Group</h3>
        <p className="text-gray-600 mb-6">
          Are you sure you want to leave <strong>{groupName}</strong>? You will no longer have access to group content and will need to request to join again.
        </p>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Leave Group
          </button>
        </div>
      </div>
    </div>
  );
}
