// User type (for both current user and recipients)
export type User = {
  id: string; // Must match WebSocket user IDs
  name: string;
  avatar?: string;
  lastOnline?: Date; // Optional for "Last seen" functionality
  followsYou?: boolean; // Whether this user follows the current user
  youFollow?: boolean; // Whether the current user follows this user
};