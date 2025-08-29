"use client";
import React from "react";
import { Users } from "lucide-react";
import type { GroupInvitation } from "../types";

export default function InvitationSentItem({
  invitation,
  onPreview,
}: {
  invitation: GroupInvitation;
  onPreview?: () => void;
}) {
  return (
    <div
      className="bg-gray-50 border border-gray-200 rounded-lg p-4 cursor-pointer hover:bg-gray-50/70 transition-colors"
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
            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
              <Users className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900">
                You {invitation.invitee_id === invitation.group?.creator_id ? "requested to join" : "invited"}{" "}
                {invitation.invitee_id === invitation.group?.creator_id ? (
                  <span className="font-semibold">{invitation.group?.name}</span>
                ) : (
                  <>
                    <span className="text-blue-600">{(invitation as any).invitee?.first_name} {(invitation as any).invitee?.last_name}</span>
                    {" "}to join{" "}
                    <span className="font-semibold">{invitation.group?.name}</span>
                  </>
                )}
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
      </div>
    </div>
  );
}
