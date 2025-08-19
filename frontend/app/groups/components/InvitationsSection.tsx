"use client";
import React from "react";
import type { GroupInvitation } from "../types";
import InvitationReceivedItem from "./InvitationReceivedItem";
import InvitationSentItem from "./InvitationSentItem";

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
            />
          ))}

        {invitationTab === "sent" &&
          sentInvitations.map((invitation) => (
            <InvitationSentItem key={invitation.id} invitation={invitation} />
          ))}
      </div>
    </div>
  );
}
