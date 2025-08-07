package groups

import "log"

// CleanupUserInvitations removes all invitation records for a user and group
// This should be called when a user leaves a group to prevent unique constraint violations
func (r *Repository) CleanupUserInvitations(userID, groupID string) error {
	log.Printf("[DEBUG] CleanupUserInvitations called: userID=%s, groupID=%s", userID, groupID)
	
	// First, check what invitations exist before cleanup
	checkQuery := `SELECT id, inviter_id, invitee_id, status FROM group_invitations WHERE group_id = ? AND (inviter_id = ? OR invitee_id = ?)`
	rows, err := r.db.Query(checkQuery, groupID, userID, userID)
	if err != nil {
		log.Printf("[ERROR] Failed to query existing invitations: %v", err)
		return err
	}
	defer rows.Close()
	
	var invitationCount int
	for rows.Next() {
		var id, inviterID, inviteeID, status string
		err := rows.Scan(&id, &inviterID, &inviteeID, &status)
		if err != nil {
			log.Printf("[ERROR] Failed to scan invitation row: %v", err)
			continue
		}
		log.Printf("[DEBUG] Found invitation to cleanup: id=%s, inviter=%s, invitee=%s, status=%s", id, inviterID, inviteeID, status)
		invitationCount++
	}
	
	log.Printf("[DEBUG] Found %d invitations to cleanup for user %s in group %s", invitationCount, userID, groupID)
	
	// Delete all invitations where the user is either the inviter or invitee for this group
	deleteQuery := `DELETE FROM group_invitations WHERE group_id = ? AND (inviter_id = ? OR invitee_id = ?)`
	
	result, err := r.db.Exec(deleteQuery, groupID, userID, userID)
	if err != nil {
		log.Printf("[ERROR] Failed to delete invitations: %v", err)
		return err
	}
	
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		log.Printf("[ERROR] Failed to get rows affected: %v", err)
		return err
	}
	
	log.Printf("[DEBUG] Successfully deleted %d invitation records for user %s in group %s", rowsAffected, userID, groupID)
	return nil
}
