"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useWebSocket } from "../../../lib/useWebSocket";
import type { Group, GroupInvitation, User } from "../types";

export function useGroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [receivedInvitations, setReceivedInvitations] = useState<GroupInvitation[]>([]);
  const [sentInvitations, setSentInvitations] = useState<GroupInvitation[]>([]);
  const [invitationTab, setInvitationTab] = useState<"received" | "sent">("received");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "my-groups" | "invitations">("all");
  const [user, setUser] = useState<User | null>(null);
  const { lastMessage } = useWebSocket();

  useEffect(() => {
    if (activeTab === "invitations") {
      fetchReceivedInvitations();
      fetchSentInvitations();
    } else {
      fetchGroups();
    }
  }, [activeTab]);

  // Initial load - fetch invitations and user data on component mount
  useEffect(() => {
    fetchReceivedInvitations();
    fetchSentInvitations();
    fetchCurrentUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle real-time WebSocket messages for group invitations and join requests
  useEffect(() => {
    if (!lastMessage) return;
    if (lastMessage.type === "group_invite" || lastMessage.type === "group_join_request") {
      fetchReceivedInvitations();
    } else if (lastMessage.type === "member_joined") {
      toast.success(`${lastMessage.data.member} is now a member of ${lastMessage.data.group_name}`);
      fetchReceivedInvitations();
    } else if (
      lastMessage.type === "join_request_accepted" ||
      lastMessage.type === "join_request_rejected"
    ) {
      fetchGroups();
      fetchSentInvitations();
    } else if (lastMessage.type === "join_request_cancelled") {
      fetchReceivedInvitations();
    } else if (lastMessage.type === "member_left") {
      if (lastMessage.data.user_id === user?.id) {
        fetchReceivedInvitations();
        fetchSentInvitations();
      } else {
        fetchReceivedInvitations();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage]);

  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get("http://localhost:8080/api/auth/me", { withCredentials: true });
      setUser(response.data);
    } catch (error) {
      console.error("Error fetching current user:", error);
    }
  };

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const endpoint = activeTab === "my-groups" ? "/api/groups/my-groups" : "/api/groups";
      const response = await axios.get(`http://localhost:8080${endpoint}`, { withCredentials: true });
      const groupsData: Group[] = response.data || [];
      setGroups(groupsData);
    } catch (error) {
      console.error("Error fetching groups:", error);
      toast.error("Failed to load groups");
    } finally {
      setLoading(false);
    }
  };

  const fetchReceivedInvitations = async () => {
    try {
      const response = await axios.get("http://localhost:8080/api/groups/invitations", { withCredentials: true });
      setReceivedInvitations(response.data || []);
    } catch (error) {
      console.error("[ERROR] Frontend: Error fetching received invitations:", error);
    }
  };

  const fetchSentInvitations = async () => {
    try {
      const response = await axios.get("http://localhost:8080/api/groups/invitations/sent", { withCredentials: true });
      setSentInvitations(response.data || []);
    } catch (error) {
      console.error("Error fetching sent invitations:", error);
    }
  };

  const joinGroup = async (groupId: string) => {
    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/join`, {}, { withCredentials: true });
      toast.success("Join request sent!");
      fetchGroups();
    } catch (error: any) {
      console.error("Error joining group:", error);
      const errorMessage = error.response?.data?.error || error.response?.data || "Failed to join group";
      toast.error(errorMessage);
    }
  };

  const cancelJoinRequest = async (groupId: string) => {
    try {
      await axios.delete(`http://localhost:8080/api/groups/${groupId}/join`, { withCredentials: true });
      toast.success("Join request cancelled!");
      fetchGroups();
    } catch (error) {
      console.error("Error cancelling join request:", error);
      toast.error("Failed to cancel join request");
    }
  };

  const acceptInvitation = async (invitationId: string) => {
    try {
      await axios.post(
        `http://localhost:8080/api/groups/invitations/${invitationId}/accept`,
        {},
        { withCredentials: true }
      );
      fetchReceivedInvitations();
      fetchGroups();
    } catch (error) {
      console.error("Error accepting invitation:", error);
      toast.error("Failed to accept invitation");
    }
  };

  const rejectInvitation = async (invitationId: string) => {
    try {
      await axios.post(
        `http://localhost:8080/api/groups/invitations/${invitationId}/reject`,
        {},
        { withCredentials: true }
      );
      toast.success("Invitation rejected.");
      fetchReceivedInvitations();
    } catch (error) {
      console.error("Error rejecting invitation:", error);
      toast.error("Failed to reject invitation");
    }
  };

  return {
    // state
    groups,
    receivedInvitations,
    sentInvitations,
    invitationTab,
    setInvitationTab,
    loading,
    activeTab,
    setActiveTab,
    user,
    // actions
    joinGroup,
    cancelJoinRequest,
    acceptInvitation,
    rejectInvitation,
  };
}
