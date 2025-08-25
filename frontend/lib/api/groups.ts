import api from '../axios';
import type { Group, GroupInvitation } from '../../app/groups/types';

export async function getGroups(): Promise<Group[]> {
  const res = await api.get('/api/groups');
  return (res.data || []) as Group[];
}

export async function getMyGroups(): Promise<Group[]> {
  const res = await api.get('/api/groups/my-groups');
  return (res.data || []) as Group[];
}

export async function getReceivedInvitations(): Promise<GroupInvitation[]> {
  const res = await api.get('/api/groups/invitations');
  return (res.data || []) as GroupInvitation[];
}

export async function getSentInvitations(): Promise<GroupInvitation[]> {
  const res = await api.get('/api/groups/invitations/sent');
  return (res.data || []) as GroupInvitation[];
}

export async function postJoinGroup(groupId: string): Promise<void> {
  await api.post(`/api/groups/${groupId}/join`, {});
}

export async function deleteJoinRequest(groupId: string): Promise<void> {
  await api.delete(`/api/groups/${groupId}/join`);
}

export async function acceptInvitation(invitationId: string): Promise<void> {
  await api.post(`/api/groups/invitations/${invitationId}/accept`, {});
}

export async function rejectInvitation(invitationId: string): Promise<void> {
  await api.post(`/api/groups/invitations/${invitationId}/reject`, {});
}
