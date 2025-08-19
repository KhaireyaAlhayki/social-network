export interface NotificationItem {
  id: string;
  type: string;
  title?: string;
  content?: string;
  related_id?: string;
  sender_id?: string;
  is_read?: boolean;
  created_at?: string;
}
