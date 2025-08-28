export interface NotificationItem {
  id: string;
  type: string;
  title?: string;
  content?: string;
  related_id?: string;
  sender_id?: string;
  sender_name?: string;
  sender_avatar?: string;
  is_read?: boolean;
  created_at?: string;
}

export type User = {
  id: string; // Must match WebSocket user IDs
  name: string;
  avatar?: string;
  lastOnline?: Date; // Optional for "Last seen" functionality
  followsYou?: boolean; // Whether this user follows the current user
  youFollow?: boolean; // Whether the current user follows this user
};
