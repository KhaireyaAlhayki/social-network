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
	"social-network/internal/posts"

	"github.com/gorilla/mux"
)

func (s *Server) HandleGetPosts(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	//! Log user information to terminal
	// log.Printf("=== USER INFO ===")
	// log.Printf("User ID: %s", currentUser.ID)
	// log.Printf("Name: %s %s", currentUser.FirstName, currentUser.LastName)
	// log.Printf("Email: %s", currentUser.Email)
	// log.Printf("Avatar: %v", currentUser.AvatarPath)
	// log.Printf("Is Public: %v", currentUser.IsPublic)
	// log.Printf("Created At: %v", currentUser.CreatedAt)
	// log.Printf("Updated At: %v", currentUser.UpdatedAt)
	// log.Printf("==================")

	posts, err := s.PostRepo.GetFeedForUser(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get posts")
		return
	}
	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) HandleCreatePost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	contentType := r.Header.Get("Content-Type")
	var content, privacy string
	var allowedFollowers []string
	var imagePath *string

	if strings.HasPrefix(contentType, "multipart/form-data") {
		err := r.ParseMultipartForm(20 << 20) // 20MB max
		if err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid multipart form")
			return
		}
		content = r.FormValue("content")
		privacy = r.FormValue("privacy")
		// Accept both keys to be robust to different form encodings
		if vals, ok := r.Form["allowed_followers"]; ok && len(vals) > 0 {
			allowedFollowers = vals
		}
		if vals, ok := r.Form["allowed_followers[]"]; ok && len(vals) > 0 {
			// merge unique
			added := map[string]struct{}{}
			for _, v := range allowedFollowers { added[v] = struct{}{} }
			for _, v := range vals { if _, ok := added[v]; !ok { allowedFollowers = append(allowedFollowers, v) } }
		}

		file, handler, err := r.FormFile("image")
		if err == nil && file != nil {
			defer file.Close()
			ext := strings.ToLower(filepath.Ext(handler.Filename))
			if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" {
				auth.WriteError(w, http.StatusBadRequest, "Only JPEG, PNG, and GIF files are allowed")
				return
			}
			uploadDir := "./static/uploads"
			if err := os.MkdirAll(uploadDir, 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to create upload directory")
				return
			}
			filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), handler.Filename)
			fpath := filepath.Join(uploadDir, filename)
			dst, err := os.Create(fpath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save image")
				return
			}
			defer dst.Close()
			if _, err := io.Copy(dst, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to write image file")
				return
			}
			relPath := "/static/uploads/" + filename
			imagePath = &relPath
		}
	} else {
		var req struct {
			Content          string   `json:"content"`
			Privacy          string   `json:"privacy"`
			AllowedFollowers []string `json:"allowed_followers"`
			ImagePath        *string  `json:"image_path"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		content = req.Content
		privacy = req.Privacy
		allowedFollowers = req.AllowedFollowers
		imagePath = req.ImagePath
	}

	post := &posts.Post{
		UserID:    currentUser.ID,
		Content:   content,
		Privacy:   privacy,
		ImagePath: imagePath,
	}

	if err := s.PostRepo.Create(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create post")
		return
	}

	// If private, store allowed followers
	if privacy == "private" && len(allowedFollowers) > 0 {
		err := s.PostRepo.SetPostAllowedFollowers(post.ID, allowedFollowers)
		if err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to set allowed followers")
			return
		}
	}

	auth.WriteJSON(w, http.StatusCreated, post)
}

func (s *Server) HandleGetPost(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	postID := vars["id"]

	// This endpoint doesn't require auth, but we still want to recognize the
	// viewer if they are authenticated via session cookie. Do NOT rely on
	// context here because this route isn't wrapped with RequireAuth.
	userID := ""
	if user, err := s.AuthService.GetCurrentUser(r); err == nil && user != nil {
		userID = user.ID
	}

	post, err := s.PostRepo.GetByIDForUser(postID, userID)
	if err != nil {
		// Fall back to group post lookup. Group posts require membership.
		if gp, err2 := s.PostRepo.GetGroupPostByID(postID); err2 == nil && gp != nil && gp.GroupID != nil {
			// Must be authenticated and a member of the group
			if userID == "" {
				auth.WriteError(w, http.StatusNotFound, "Post not found")
				return
			}
			isMember, merr := s.GroupRepo.IsMember(*gp.GroupID, userID)
			if merr != nil || !isMember {
				auth.WriteError(w, http.StatusNotFound, "Post not found")
				return
			}
			auth.WriteJSON(w, http.StatusOK, gp)
			return
		}
		auth.WriteError(w, http.StatusNotFound, "Post not found")
		return
	}

	auth.WriteJSON(w, http.StatusOK, post)
}

func (s *Server) HandleUpdatePost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	postID := vars["id"]

	post, err := s.PostRepo.GetByID(postID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Post not found")
		return
	}

	if post.UserID != currentUser.ID {
		auth.WriteError(w, http.StatusForbidden, "Can only update own posts")
		return
	}

	var req struct {
		Content string `json:"content"`
		Privacy string `json:"privacy"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	post.Content = req.Content
	post.Privacy = req.Privacy

	if err := s.PostRepo.Update(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update post")
		return
	}

	auth.WriteJSON(w, http.StatusOK, post)
}

func (s *Server) HandleDeletePost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	postID := vars["id"]

	post, err := s.PostRepo.GetByID(postID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Post not found")
		return
	}

	if post.UserID != currentUser.ID {
		auth.WriteError(w, http.StatusForbidden, "Can only delete own posts")
		return
	}

	if err := s.PostRepo.Delete(postID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to delete post")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Post deleted successfully"})
}

func (s *Server) HandleCreateComment(w http.ResponseWriter, r *http.Request) {
	// Require authentication for comments (same as posts)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Debug log
	log.Printf("Creating comment for user: %s (%s %s)", currentUser.ID, currentUser.FirstName, currentUser.LastName)

	vars := mux.Vars(r)
	postID := vars["id"]
	userID := currentUser.ID

	// Ensure the user is allowed to view/comment on the post, including private visibility.
	// First, check normal posts table. If not found, attempt group_posts with membership check.
	if _, err := s.PostRepo.GetByIDForUser(postID, userID); err != nil {
		// Try group post path
		if gp, err2 := s.PostRepo.GetGroupPostByID(postID); err2 == nil && gp != nil && gp.GroupID != nil {
			// Verify user is a member of the group
			isMember, merr := s.GroupRepo.IsMember(*gp.GroupID, userID)
			if merr != nil || !isMember {
				auth.WriteError(w, http.StatusNotFound, "Post not found or not accessible")
				return
			}
			// Accessible as group post; proceed to accept the comment
		} else {
			auth.WriteError(w, http.StatusNotFound, "Post not found or not accessible")
			return
		}
	}

	contentType := r.Header.Get("Content-Type")
	var content string
	var imagePath *string

	if strings.HasPrefix(contentType, "multipart/form-data") {
		err := r.ParseMultipartForm(10 << 20)
		if err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid multipart form")
			return
		}
		content = r.FormValue("content")
		file, handler, err := r.FormFile("image")
		if err == nil && file != nil {
			defer file.Close()
			ext := strings.ToLower(filepath.Ext(handler.Filename))
			if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" {
				auth.WriteError(w, http.StatusBadRequest, "Only JPEG, PNG, and GIF files are allowed")
				return
			}
			uploadDir := "./static/uploads"
			if err := os.MkdirAll(uploadDir, 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to create upload directory")
				return
			}
			filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), handler.Filename)
			fpath := filepath.Join(uploadDir, filename)
			dst, err := os.Create(fpath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save image")
				return
			}
			defer dst.Close()
			if _, err := io.Copy(dst, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to write image file")
				return
			}
			relPath := "/static/uploads/" + filename
			imagePath = &relPath
		}
	} else {
		var req struct {
			Content   string  `json:"content"`
			ImagePath *string `json:"image_path"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		content = req.Content
		imagePath = req.ImagePath
	}

	comment := &posts.Comment{
		PostID:    postID,
		UserID:    userID,
		Content:   content,
		ImagePath: imagePath,
	}

	if err := s.PostRepo.CreateComment(comment); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create comment")
		return
	}

	// Get the created comment with user information
	createdComment, err := s.PostRepo.GetCommentByID(comment.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to retrieve created comment")
		return
	}

	// Debug log
	log.Printf("Comment created successfully: %s by user: %s", comment.ID, currentUser.ID)

	auth.WriteJSON(w, http.StatusCreated, createdComment)
}
