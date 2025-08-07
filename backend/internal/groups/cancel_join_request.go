package groups

// CancelJoinRequest cancels a pending join request by deleting the invitation
func (r *Repository) CancelJoinRequest(userID, groupID string) error {
	// Check if a pending join request exists
	existingInvitation, err := r.GetInvitationByUserAndGroup(userID, groupID)
	if err != nil {
		return &GroupError{Message: "No pending join request found"}
	}
	if existingInvitation == nil || existingInvitation.Status != "pending" {
		return &GroupError{Message: "No pending join request found"}
	}

	// Delete the invitation
	query := `DELETE FROM group_invitations WHERE id = ?`
	_, err = r.db.Exec(query, existingInvitation.ID)
	if err != nil {
		return err
	}

	return nil
}
