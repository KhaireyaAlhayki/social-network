-- Revert group_invitations unique constraint back to UNIQUE(group_id, invitee_id)
-- This matches the previous schema from migration 000020
 
DROP TABLE IF EXISTS group_invitations_old;
CREATE TABLE group_invitations_old (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    inviter_id TEXT NOT NULL,
    invitee_id TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(group_id, invitee_id)
);

INSERT INTO group_invitations_old (id, group_id, inviter_id, invitee_id, status, created_at)
SELECT id, group_id, inviter_id, invitee_id, status, created_at
FROM group_invitations;

DROP TABLE group_invitations;
ALTER TABLE group_invitations_old RENAME TO group_invitations;
