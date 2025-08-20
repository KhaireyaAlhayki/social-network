-- Update group_invitations unique constraint to allow multiple join requests per group
-- New constraint: UNIQUE(group_id, inviter_id, invitee_id)
-- This permits many users (different inviter_id) to request to the same group's creator (same invitee_id),
-- and also permits a creator to invite many different users (different invitee_id) to the same group.
-- It only prevents exact duplicate records of the same triplet.
 
DROP TABLE IF EXISTS group_invitations_new;
CREATE TABLE group_invitations_new (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    inviter_id TEXT NOT NULL,
    invitee_id TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(group_id, inviter_id, invitee_id)
);

INSERT INTO group_invitations_new (id, group_id, inviter_id, invitee_id, status, created_at)
SELECT id, group_id, inviter_id, invitee_id, status, created_at
FROM group_invitations;

DROP TABLE group_invitations;
ALTER TABLE group_invitations_new RENAME TO group_invitations;
