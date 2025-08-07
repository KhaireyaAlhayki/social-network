package groups

import "time"

// AcceptInvitationAsCreator accepts an invitation/join request as the group creator
// This adds the inviter (person who requested to join) as a member
func (r *Repository) AcceptInvitationAsCreator(invitationID, creatorID string) error {
	// Get the invitation details
	invitation, err := r.GetInvitationByID(invitationID)
	if err != nil {
		return err
	}

	// Verify that the current user is the invitee (group creator)
	if invitation.InviteeID != creatorID {
		return &GroupError{Message: "You are not authorized to accept this invitation"}
	}

	// Update the invitation status to accepted
	query := `
		UPDATE group_invitations 
		SET status = 'accepted' 
		WHERE id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, invitationID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return &GroupError{Message: "Invitation not found or already processed"}
	}

	// Add the inviter (person who requested to join) as a member
	member := &Member{
		GroupID:   invitation.GroupID,
		UserID:    invitation.InviterID, // The person who requested to join
		Status:    "accepted",
		CreatedAt: time.Now(),
	}

	return r.AddMember(member)
}
