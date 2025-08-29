// Shared types for Groups feature

export interface User {
  id: string;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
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
  is_creator?: boolean;
  has_pending_request?: boolean;
  // Some list views include the creator object
  creator?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string | null;
  };
}

export interface Member {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string | null;
  };
}

export interface EventOption {
  id: string;
  event_id: string;
  option_text: string;
  option_order: number;
  created_at: string;
}

export interface EventResponse {
  id: string;
  event_id: string;
  user_id: string;
  option_id: string;
  created_at: string;
}

export interface EventVoter {
  user_id: string;
  first_name: string;
  last_name: string;
  avatar_path: string;
}

export interface EventVoterDetails {
  option_id: string;
  option_text: string;
  voters: EventVoter[];
}

export interface Event {
  id: string;
  group_id: string;
  title: string;
  description: string;
  event_date: string;
  created_by: string;
  created_at: string;
  options: EventOption[];
  user_response?: EventResponse;
  response_counts: { [key: string]: number };
  creator_name?: string;
}

export interface Post {
  id: string;
  user_id: string;
  group_id?: string;
  content: string;
  image_path?: string;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
  comment_count: number;
}

// Invitations shared type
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
  // optional typing used in UI for 'sent' list
  invitee?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
}

// UI props for group-related components
export interface GroupSearchProps {
  groups: Group[];
  onFilteredGroupsChange: (filteredGroups: Group[]) => void;
  placeholder?: string;
}
