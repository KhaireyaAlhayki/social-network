-- Add 'new_follower' to notifications.type CHECK constraint in SQLite
-- SQLite doesn't support altering CHECK directly; recreate the table
-- NOTE: Do not wrap in an explicit transaction here; the migration runner manages transactions

-- Create new table with updated CHECK constraint
CREATE TABLE notifications_new (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('follow_request', 'new_follower', 'group_invitation', 'group_join_request', 'group_event', 'message')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    related_id TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Copy existing data
INSERT INTO notifications_new (id, user_id, type, title, content, related_id, is_read, created_at)
SELECT id, user_id, type, title, content, related_id, is_read, created_at FROM notifications;

-- Replace old table
DROP TABLE notifications;
ALTER TABLE notifications_new RENAME TO notifications;
