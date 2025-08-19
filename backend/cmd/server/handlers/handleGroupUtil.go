package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"social-network/internal/auth"
	"social-network/internal/groups"
	"social-network/internal/posts"
	"github.com/gorilla/mux"
)

func (s *Server) HandleGetGroupMembers(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	members, err := s.GroupRepo.GetMembersByGroupID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group members")
		return
	}

	auth.WriteJSON(w, http.StatusOK, members)
}

func (s *Server) HandleGetGroupPosts(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	posts, err := s.PostRepo.GetGroupPostsByGroupID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group posts")
		return
	}

	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) HandleUpdateGroupAvatar(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Check if user is the group creator
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Group not found")
		return
	}

	if group.CreatorID != currentUser.ID {
		auth.WriteError(w, http.StatusForbidden, "Only group creator can update avatar")
		return
	}

	// Parse multipart form
	err = r.ParseMultipartForm(10 << 20) // 10 MB limit
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
		return
	}

	// Handle avatar upload
	file, header, err := r.FormFile("avatar")
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Avatar file is required")
		return
	}
	defer file.Close()

	// Validate file type
	if !strings.HasPrefix(header.Header.Get("Content-Type"), "image/") {
		auth.WriteError(w, http.StatusBadRequest, "Avatar must be an image file")
		return
	}

	// Generate unique filename
	ext := filepath.Ext(header.Filename)
	filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)

	// Ensure upload directory exists
	uploadDir := filepath.Join(".", "static", "uploads", "groups", groupID)
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to prepare upload directory")
		return
	}

	// Save file
	filePath := filepath.Join(uploadDir, filename)
	dst, err := os.Create(filePath)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create avatar file")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to save avatar")
		return
	}

	// Update group with avatar path
	avatarPath := filepath.ToSlash(filepath.Join("/static", "uploads", "groups", groupID, filename))
	if err := s.GroupRepo.UpdateGroupAvatar(groupID, avatarPath); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update group avatar")
		return
	}

	// Return updated group with proper response format
	updatedGroup, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get updated group")
		return
	}

	// Format response similar to handleGetGroup for consistency
	response := map[string]interface{}{
		"id":           updatedGroup.ID,
		"name":         updatedGroup.Name,
		"description":  updatedGroup.Description,
		"creator_id":   updatedGroup.CreatorID,
		"avatar_path":  updatedGroup.AvatarPath,
		"created_at":   updatedGroup.CreatedAt,
		"creator":      updatedGroup.Creator,
		"members":      updatedGroup.Members,
		"member_count": len(updatedGroup.Members),
		"is_member":    true, // User updating avatar is always a member (creator)
		"is_creator":   true,
	}

	auth.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) HandleCreateGroupPost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	// Support both JSON bodies and multipart/form-data (for image upload)
	contentType := r.Header.Get("Content-Type")
	var content string
	var imagePath string

	if strings.HasPrefix(contentType, "multipart/form-data") {
		// Parse multipart form
		if err := r.ParseMultipartForm(10 << 20); err != nil { // 10MB
			auth.WriteError(w, http.StatusBadRequest, "Invalid multipart form")
			return
		}

		content = r.FormValue("content")

		// Optional image
		file, header, err := r.FormFile("image")
		if err == nil && header != nil {
			defer file.Close()

			// Validate extension (basic)
			ext := strings.ToLower(filepath.Ext(header.Filename))
			if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" && ext != ".webp" {
				auth.WriteError(w, http.StatusBadRequest, "Unsupported image type")
				return
			}

			// Ensure upload directory
			uploadDir := filepath.Join(".", "static", "uploads", "groups", groupID)
			if err := os.MkdirAll(uploadDir, 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to prepare upload directory")
				return
			}

			// Unique file name
			filename := time.Now().Format("20060102_150405") + ext
			dstPath := filepath.Join(uploadDir, filename)

			dst, err := os.Create(dstPath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save image")
				return
			}
			defer dst.Close()

			if _, err := io.Copy(dst, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to write image")
				return
			}

			// Public path
			imagePath = filepath.ToSlash(filepath.Join("/static", "uploads", "groups", groupID, filename))
		}

		// Require at least content or an image
		if content == "" && imagePath == "" {
			auth.WriteError(w, http.StatusBadRequest, "Content or image is required")
			return
		}
	} else {
		// JSON body
		var req struct {
			Content string `json:"content"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		content = req.Content
		if content == "" {
			auth.WriteError(w, http.StatusBadRequest, "Content is required")
			return
		}
	}

	var imgPtr *string
	if imagePath != "" {
		imgPtr = &imagePath
	}

	post := &posts.Post{
		GroupID:   &groupID,
		UserID:    currentUser.ID,
		Content:   content,
		ImagePath: imgPtr,
	}

	if err := s.PostRepo.CreateGroupPost(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create group post")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, post)
}

// Group message handlers
func (s *Server) HandleGetGroupMessages(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	messages, err := s.GroupRepo.GetGroupMessages(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group messages")
		return
	}

	auth.WriteJSON(w, http.StatusOK, messages)
}

func (s *Server) HandleSendGroupMessage(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	var content string
	var imagePath *string

	// Check if this is a multipart form (image upload) or JSON (text only)
	contentType := r.Header.Get("Content-Type")
	if strings.Contains(contentType, "multipart/form-data") {
		// Handle multipart form data (image upload)
		err := r.ParseMultipartForm(15 << 20) // 15 MB limit to support larger GIFs
		if err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
			return
		}

		content = r.FormValue("content")

		// Handle image upload if present
		file, header, err := r.FormFile("image")
		if err == nil {
			defer file.Close()

			// Validate file type (support images and GIFs)
			contentType := header.Header.Get("Content-Type")
			if !strings.HasPrefix(contentType, "image/") {
				auth.WriteError(w, http.StatusBadRequest, "File must be an image or GIF")
				return
			}

			// Validate file size (10MB for GIFs, 5MB for other images)
			maxSize := int64(5 * 1024 * 1024) // 5MB default
			if contentType == "image/gif" {
				maxSize = int64(10 * 1024 * 1024) // 10MB for GIFs
			}
			if header.Size > maxSize {
				sizeLabel := "5MB"
				if contentType == "image/gif" {
					sizeLabel = "10MB"
				}
				auth.WriteError(w, http.StatusBadRequest, fmt.Sprintf("File size must be less than %s", sizeLabel))
				return
			}

			// Generate unique filename
			ext := filepath.Ext(header.Filename)
			filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)
			filePath := filepath.Join("uploads", filename)

			// Create uploads directory if it doesn't exist
			if err := os.MkdirAll("uploads", 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to create upload directory")
				return
			}

			// Save file
			dst, err := os.Create(filePath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save file")
				return
			}
			defer dst.Close()

			if _, err := io.Copy(dst, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save file")
				return
			}

			imagePath = &filePath
		}
	} else {
		// Handle JSON request (text only)
		var req struct {
			Content string `json:"content"`
		}

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}

		content = req.Content
	}

	if content == "" && imagePath == nil {
		auth.WriteError(w, http.StatusBadRequest, "Message content or image is required")
		return
	}

	message := &groups.GroupMessage{
		SenderID:  currentUser.ID,
		GroupID:   groupID,
		Content:   content,
		ImagePath: imagePath,
	}

	if err := s.GroupRepo.CreateGroupMessage(message); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to send message")
		return
	}

	// Get sender info for WebSocket broadcast
	message.SenderName = currentUser.FirstName + " " + currentUser.LastName
	log.Printf("[DEBUG] Setting sender name: '%s' (FirstName: '%s', LastName: '%s')", message.SenderName, currentUser.FirstName, currentUser.LastName)
	if currentUser.AvatarPath != nil {
		message.SenderAvatar = *currentUser.AvatarPath
	}

	// Get group info for WebSocket notification
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		log.Printf("Failed to get group info for notification: %v", err)
	}

	// Send WebSocket notification to group members - FIXED to include sender info
	senderName := currentUser.FirstName + " " + currentUser.LastName
	groupName := "Group"
	groupAvatar := ""

	if group != nil {
		groupName = group.Name
		if group.AvatarPath != nil && *group.AvatarPath != "" {
			groupAvatar = *group.AvatarPath
		}
	}

	notification := map[string]interface{}{
		"type":         "group_message",
		"group_id":     groupID,
		"group_name":   groupName,
		"group_avatar": groupAvatar,
		"message_id":   message.ID,
		"sender_id":    message.SenderID,
		"sender_name":  senderName,
		"content":      message.Content,
		"image_path":   message.ImagePath,
		"timestamp":    message.CreatedAt.Unix(),
	}
	log.Printf("[DEBUG] FIXED WebSocket - sender_name: '%s', group_name: '%s', group_avatar: '%s'", senderName, groupName, groupAvatar)
	notificationBytes, _ := json.Marshal(notification)

	// Use SendToGroup method for reliable group message broadcasting
	s.WsHub.SendToGroup(groupID, notificationBytes, message.SenderID)
	log.Printf("[DEBUG] Sent group message via SendToGroup to group %s, excluding sender %s", groupID, message.SenderID)

	auth.WriteJSON(w, http.StatusCreated, message)
}

