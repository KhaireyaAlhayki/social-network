package notifications

// DeleteByRelatedID deletes notifications by related ID and type
func (r *Repository) DeleteByRelatedID(userID, relatedID, notificationType string) error {
	query := `DELETE FROM notifications WHERE user_id = ? AND related_id = ? AND type = ?`
	_, err := r.db.Exec(query, userID, relatedID, notificationType)
	return err
}
