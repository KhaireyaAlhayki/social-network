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
}

export interface Member {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  user: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path: string;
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
