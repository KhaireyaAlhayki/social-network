package groups

// GetInvitationByID retrieves an invitation by its ID
func (r *Repository) GetInvitationByID(invitationID string) (*GroupInvitation, error) {
	query := `
		SELECT id, group_id, inviter_id, invitee_id, status, created_at
		FROM group_invitations
		WHERE id = ?
	`

	row := r.db.QueryRow(query, invitationID)
	invitation := &GroupInvitation{}

	err := row.Scan(
		&invitation.ID, &invitation.GroupID, &invitation.InviterID,
		&invitation.InviteeID, &invitation.Status, &invitation.CreatedAt,
	)

	if err != nil {
		return nil, err
	}

	return invitation, nil
}
