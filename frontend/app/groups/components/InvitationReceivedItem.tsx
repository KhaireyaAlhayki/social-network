"use client";
import React from "react";
import { Users } from "lucide-react";
import type { GroupInvitation } from "../types";

export default function InvitationReceivedItem({
  invitation,
  onAccept,
  onReject,
  onPreview,
}: {
  invitation: GroupInvitation;
  onAccept: (invitationId: string) => void;
  onReject: (invitationId: string) => void;
  onPreview?: () => void;
}) {
  return (
    <div
      className="bg-blue-50 border border-blue-200 rounded-lg p-4 cursor-pointer hover:bg-blue-50/70 transition-colors"
      onClick={onPreview}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          onPreview?.();
        }
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900">
                <span className="text-blue-600">{invitation.inviter?.first_name} {invitation.inviter?.last_name}</span>
                {" "}{invitation.invitee_id === invitation.group?.creator_id ? "requested to join" : "invited you to join"}{" "}
                <span className="font-semibold">{invitation.group?.name}</span>
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className={`text-xs px-2 py-1 rounded-full ${
                  invitation.status === "pending"
                    ? "bg-yellow-100 text-yellow-800"
                    : invitation.status === "accepted"
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}>
                  {invitation.status.charAt(0).toUpperCase() + invitation.status.slice(1)}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(invitation.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>
        {invitation.status === "pending" && (
          <div className="flex items-center gap-2 ml-4">
            <button
              onClick={(e) => { e.stopPropagation(); onAccept(invitation.id); }}
              className="bg-green-600 text-white px-4 py-2 rounded-md text-sm hover:bg-green-700 transition-colors"
            >
              Accept
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onReject(invitation.id); }}
              className="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700 transition-colors"
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
