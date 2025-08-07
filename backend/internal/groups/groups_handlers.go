package groups

import (
	"encoding/json"
	"net/http"
)

// HandleGetUserMemberGroups handles getting groups where user is a member
// This keeps group-related logic in the groups package following good practices
func (r *Repository) HandleGetUserMemberGroups(w http.ResponseWriter, userID string) {
	groups, err := r.GetUserMemberGroups(userID)
	if err != nil {
		http.Error(w, "Failed to get member groups", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(groups)
}

// GetUserMemberGroups returns groups where the user is an accepted member
func (r *Repository) GetUserMemberGroups(userID string) ([]*Group, error) {
	query := `
		SELECT DISTINCT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path,
		       COALESCE(member_counts.count, 0) as member_count
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		JOIN group_members gm ON g.id = gm.group_id
		LEFT JOIN (
			SELECT group_id, COUNT(*) as count
			FROM group_members
			WHERE status = 'accepted'
			GROUP BY group_id
		) member_counts ON g.id = member_counts.group_id
		WHERE gm.user_id = ? AND gm.status = 'accepted'
		ORDER BY g.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []*Group
	for rows.Next() {
		group := &Group{}
		user := &User{}

		err := rows.Scan(
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
			&group.MemberCount,
		)

		if err != nil {
			return nil, err
		}

		group.Creator = user
		groups = append(groups, group)
	}

	return groups, nil
}
