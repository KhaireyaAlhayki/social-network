// User type (for both current user and recipients)
export type User = {
    id: string; // Must match WebSocket user IDs
    name: string;
    avatar?: string;
    // lastOnline?: Date; // Optional for "Last seen" functionality
  };
  
  // WebSocket Message Structure
  export type WSMessage = {
    id: string;
    type: 'private_message' | 'group_message' | 'status_update';
    sender_id: string;
    recipient_id?: string;
    group_id?: string;
    content: string;
    timestamp: number;
    chat_type?: 'dm' | 'group';
  };
  
  // Status Map
  export type UserStatusMap = Record<string, 'online' | 'offline'>;
  
  // Props for Chat Components
  export interface ChatProps {
    currentUser: User;
    recipient: User;
  }
  
  // Props for PulseDot
  export interface PulseDotProps {
    isActive: boolean;
    className?: string;
  }