"use client";
import React, { useState } from "react";
import type { GroupInvitation } from "../types";
import InvitationReceivedItem from "./InvitationReceivedItem";
import InvitationSentItem from "./InvitationSentItem";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function InvitationsSection({
  invitationTab,
  onSelectTab,
  receivedInvitations,
  sentInvitations,
  onAccept,
  onReject,
}: {
  invitationTab: "received" | "sent";
  onSelectTab: (tab: "received" | "sent") => void;
  receivedInvitations: GroupInvitation[];
  sentInvitations: GroupInvitation[];
  onAccept: (invitationId: string) => void;
  onReject: (invitationId: string) => void;
}) {
  const [previewInvitation, setPreviewInvitation] = useState<GroupInvitation | null>(null);
  const pathname = usePathname();

  return (
    <div className="mb-8">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Group Invitations</h2>

      {/* Invitation Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-6 w-fit">
        <button
          onClick={() => onSelectTab("received")}
          className={`px-4 py-2 rounded-md transition-colors text-sm ${
            invitationTab === "received" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Received ({receivedInvitations.length})
        </button>
        <button
          onClick={() => onSelectTab("sent")}
          className={`px-4 py-2 rounded-md transition-colors text-sm ${
            invitationTab === "sent" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Sent ({sentInvitations.length})
        </button>
      </div>

      {/* Invitations Content */}
      <div className="space-y-4">
        {invitationTab === "received" &&
          receivedInvitations.map((invitation) => (
            <InvitationReceivedItem
              key={invitation.id}
              invitation={invitation}
              onAccept={onAccept}
              onReject={onReject}
              onPreview={() => setPreviewInvitation(invitation)}
            />
          ))}

        {invitationTab === "sent" &&
          sentInvitations.map((invitation) => (
            <InvitationSentItem key={invitation.id} invitation={invitation} onPreview={() => setPreviewInvitation(invitation)} />
          ))}
      </div>

      {/* Preview Modal */}
      {previewInvitation?.group && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPreviewInvitation(null)}></div>
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {previewInvitation.group.name}
            </h3>
            {previewInvitation.group.description && (
              <p className="text-sm text-gray-600 mb-4 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {previewInvitation.group.description}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                onClick={() => setPreviewInvitation(null)}
              >
                Close
              </button>
              <Link
                href={`/groups/${previewInvitation.group.id}`}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700"
                onClick={() => {
                  try {
                    sessionStorage.setItem(
                      'groups_return',
                      JSON.stringify({ active: 'invitations', invTab: invitationTab })
                    );
                  } catch {}
                  setPreviewInvitation(null);
                }}
              >
                View Group
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
