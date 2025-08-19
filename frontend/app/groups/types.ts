export interface User {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  creator_id: string;
  avatar_path?: string;
  created_at: string;
  member_count?: number;
  is_member?: boolean;
  has_pending_request?: boolean;
}

export interface GroupInvitation {
  id: string;
  group_id: string;
  inviter_id: string;
  invitee_id: string;
  status: string;
  created_at: string;
  group?: {
    id: string;
    name: string;
    description: string;
    creator_id: string;
  };
  inviter?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
  // invitee optional typing used in page.tsx for 'sent' list
  invitee?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
}
