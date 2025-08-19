package main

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
	"social-network/internal/followers"
	"social-network/internal/groups"
	"social-network/internal/messages"
	"social-network/internal/notifications"
	"social-network/internal/posts"
	"social-network/internal/users"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/websocket"

	"github.com/gorilla/mux"
)

type Server struct {
	db           *sqlite.DB
	authService  *auth.Service
	userRepo     *users.Repository
	followerRepo *followers.Repository
	postRepo     *posts.Repository
	groupRepo    *groups.Repository
	notifRepo    *notifications.Repository
	messageRepo  *messages.Repository
	wsHub        *websocket.Hub
}

func main() {
	// Initialize database
	db, err := sqlite.New("./data/social_network.db")
	if err != nil {
		log.Fatal("Failed to initialize database:", err)
	}
	defer db.Close()

	// Initialize repositories
	userRepo := users.NewRepository(db.DB)
	followerRepo := followers.NewRepository(db.DB)
	postRepo := posts.NewRepository(db.DB)
	groupRepo := groups.NewRepository(db.DB)
	notifRepo := notifications.NewRepository(db.DB)
	messageRepo := messages.NewRepository(db.DB)

	// Initialize auth service
	authService := auth.NewService("your-secret-key-here", userRepo)

	// Initialize WebSocket hub
	wsHub := websocket.NewHub(messageRepo, followerRepo, groupRepo)
	go wsHub.Run()

	// Initialize server
	server := &Server{
		db:           db,
		authService:  authService,
		userRepo:     userRepo,
		followerRepo: followerRepo,
		postRepo:     postRepo,
		groupRepo:    groupRepo,
		notifRepo:    notifRepo,
		messageRepo:  messageRepo,
		wsHub:        wsHub,
	}

	// Create router
	router := mux.NewRouter()

	// CORS middleware
	router.Use(Cors)

	// API routes
	api := router.PathPrefix("/api").Subrouter()

	// Auth routes
	api.HandleFunc("/auth/register", server.handleRegister).Methods("POST")
	api.HandleFunc("/auth/login", server.handleLogin).Methods("POST")
	api.HandleFunc("/auth/logout", server.handleLogout).Methods("POST")
	api.HandleFunc("/auth/me", server.handleGetCurrentUser).Methods("GET")

	// User routes
	api.HandleFunc("/users", server.handleGetUsers).Methods("GET")
	api.HandleFunc("/users/search", authService.RequireAuth(server.handleSearchUsers)).Methods("GET")
	api.HandleFunc("/users/{id}", server.handleGetUser).Methods("GET")
	api.HandleFunc("/users/{id}", authService.RequireAuth(server.handleUpdateUser)).Methods("PUT")
	api.HandleFunc("/users/{id}/follow", authService.RequireAuth(server.handleFollowUser)).Methods("POST")
	api.HandleFunc("/users/{id}/follow", authService.RequireAuth(server.handleUnfollowUser)).Methods("DELETE")
	api.HandleFunc("/users/{id}/followers", server.handleGetFollowers).Methods("GET")
	api.HandleFunc("/users/{id}/following", server.handleGetFollowing).Methods("GET")
	api.HandleFunc("/users/{id}/follow-requests", authService.RequireAuth(server.handleGetPendingFollowRequests)).Methods("GET")
	api.HandleFunc("/users/{id}/follow-requests/{followerId}/accept", authService.RequireAuth(server.handleAcceptFollowRequest)).Methods("POST")
	api.HandleFunc("/users/{id}/follow-requests/{followerId}/decline", authService.RequireAuth(server.handleDeclineFollowRequest)).Methods("POST")
	api.HandleFunc("/users/{id}/relationship", authService.RequireAuth(server.handleGetRelationshipStatus)).Methods("GET")
	api.HandleFunc("/users/{id}/posts", authService.RequireAuth(server.handleGetUserPosts)).Methods("GET")
	api.HandleFunc("/users/{id}/posts/count", authService.RequireAuth(server.handleGetUserPostCount)).Methods("GET")

	// Post routes
	api.HandleFunc("/posts", authService.RequireAuth(server.handleGetPosts)).Methods("GET")
	api.HandleFunc("/posts", authService.RequireAuth(server.handleCreatePost)).Methods("POST")
	api.HandleFunc("/posts/{id}", server.handleGetPost).Methods("GET")
	api.HandleFunc("/posts/{id}", server.handleUpdatePost).Methods("PUT")
	api.HandleFunc("/posts/{id}", server.handleDeletePost).Methods("DELETE")
	api.HandleFunc("/posts/{id}/comments", authService.RequireAuth(server.handleCreateComment)).Methods("POST")

	// Group routes - IMPORTANT: Specific routes MUST come before parameterized routes to prevent conflicts
	api.HandleFunc("/groups", authService.RequireAuth(server.handleGetGroups)).Methods("GET")
	api.HandleFunc("/groups", authService.RequireAuth(server.handleCreateGroup)).Methods("POST")
	api.HandleFunc("/groups/my-groups", authService.RequireAuth(server.handleGetMyGroups)).Methods("GET")
	api.HandleFunc("/groups/invitations", authService.RequireAuth(server.handleGetUserInvitations)).Methods("GET")
	api.HandleFunc("/groups/invitations/sent", authService.RequireAuth(server.handleGetUserSentInvitations)).Methods("GET")
	api.HandleFunc("/groups/invitations/{id}/accept", authService.RequireAuth(server.handleAcceptInvitation)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/invitations/{id}/reject", authService.RequireAuth(server.handleRejectInvitation)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}", authService.RequireAuth(server.handleGetGroup)).Methods("GET")
	api.HandleFunc("/groups/{id}/join", authService.RequireAuth(server.handleJoinGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/join", authService.RequireAuth(server.handleCancelJoinRequest)).Methods("DELETE", "OPTIONS")
	api.HandleFunc("/groups/{id}/leave", authService.RequireAuth(server.handleLeaveGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/invite", authService.RequireAuth(server.handleInviteToGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/avatar", authService.RequireAuth(server.handleUpdateGroupAvatar)).Methods("PUT", "OPTIONS")
	api.HandleFunc("/groups/{id}/members", authService.RequireAuth(server.handleGetGroupMembers)).Methods("GET")
	api.HandleFunc("/groups/{id}/posts", authService.RequireAuth(server.handleGetGroupPosts)).Methods("GET")
	api.HandleFunc("/groups/{id}/posts", authService.RequireAuth(server.handleCreateGroupPost)).Methods("POST")
	api.HandleFunc("/groups/{id}/messages", authService.RequireAuth(server.handleGetGroupMessages)).Methods("GET")
	api.HandleFunc("/groups/{id}/messages", authService.RequireAuth(server.handleSendGroupMessage)).Methods("POST")
	api.HandleFunc("/groups/{id}/events", authService.RequireAuth(server.handleGetGroupEvents)).Methods("GET")
	api.HandleFunc("/groups/{id}/events", authService.RequireAuth(server.handleCreateGroupEvent)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{groupId}/events/{eventId}/respond", authService.RequireAuth(server.handleRespondToEvent)).Methods("POST", "DELETE", "OPTIONS")
	api.HandleFunc("/groups/{groupId}/events/{eventId}/voters", authService.RequireAuth(server.handleGetEventVoters)).Methods("GET")

	// Notification routes
	api.HandleFunc("/notifications", authService.RequireAuth(server.handleGetNotifications)).Methods("GET")
	api.HandleFunc("/notifications/{id}/read", authService.RequireAuth(server.handleMarkNotificationRead)).Methods("PUT")
	api.HandleFunc("/notifications/read-all", authService.RequireAuth(server.handleMarkAllNotificationsRead)).Methods("PUT")
	api.HandleFunc("/all-posts", server.handleGetAllPosts).Methods("GET")

	// Message routes
	api.HandleFunc("/messages/history", server.handleGetMessages).Methods("GET")
	api.HandleFunc("/messages", authService.RequireAuth(server.handleSendMessage)).Methods("POST")

	// WebSocket route
	router.HandleFunc("/ws", server.handleWebSocket)
	api.HandleFunc("/follows/isFollowing", server.handleIsFollowing).Methods("GET")

	// File upload route
	api.HandleFunc("/upload", authService.RequireAuth(server.handleFileUpload)).Methods("POST")
	api.HandleFunc("/auth/upload-avatar", server.handleRegistrationAvatarUpload).Methods("POST")

	// Serve static files
	router.PathPrefix("/static/").Handler(http.StripPrefix("/static/", http.FileServer(http.Dir("./static"))))

	// Serve uploaded files
	router.PathPrefix("/uploads/").Handler(http.StripPrefix("/uploads/", http.FileServer(http.Dir("./uploads"))))

	// Serve favicon
	router.HandleFunc("/favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./static/favicon.ico")
	})

	// Root handler - redirect to API or serve frontend
	router.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			// Redirect to API docs or serve a simple welcome page
			w.Header().Set("Content-Type", "text/html")
			w.Write([]byte(`
				<!DOCTYPE html>
				<html>
				<head>
					<title>Social Network API</title>
					<link rel="icon" href="/favicon.ico" type="image/x-icon">
				</head>
				<body>
					<h1>Social Network API</h1>
					<p>API is running successfully!</p>
					<p>Available endpoints:</p>
					<ul>
						<li><a href="/api/users">/api/users</a> - Get all users</li>
						<li><a href="/api/auth/me">/api/auth/me</a> - Get current user</li>
					</ul>
				</body>
				</html>
			`))
		} else {
			http.NotFound(w, r)
		}
	})

	// Start server
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on port %s", port)
	log.Printf("Open http://localhost:%s in your browser", port)
	log.Fatal(http.ListenAndServe(":"+port, router))
}

func Cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Set CORS headers for all requests
		origin := r.Header.Get("Origin")
		if origin == "http://localhost:3000" || origin == "http://localhost:3001" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Cookie")
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Expose-Headers", "Set-Cookie")
		w.Header().Set("Vary", "Origin")

		// Handle preflight (OPTIONS) requests
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}

		// Continue with the next handler
		next.ServeHTTP(w, r)
	})
}

// Auth handlers
func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email       string `json:"email"`
		Password    string `json:"password"`
		FirstName   string `json:"first_name"`
		LastName    string `json:"last_name"`
		DateOfBirth string `json:"date_of_birth"`
		Nickname    string `json:"nickname"`
		AboutMe     string `json:"about_me"`
		AvatarPath  string `json:"avatar_path"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	// Parse date
	dateOfBirth, err := time.Parse("2006-01-02", req.DateOfBirth)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid date format")
		return
	}

	// Hash password
	passwordHash, err := users.HashPassword(req.Password)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	user := &users.User{
		Email:        req.Email,
		PasswordHash: passwordHash,
		FirstName:    req.FirstName,
		LastName:     req.LastName,
		DateOfBirth:  dateOfBirth,
		Nickname:     &req.Nickname,
		AboutMe:      &req.AboutMe,
		IsPublic:     true, // Default to public profile
	}

	// Set avatar path if provided
	if req.AvatarPath != "" {
		user.AvatarPath = &req.AvatarPath
	}

	if err := s.userRepo.Create(user); err != nil {
		log.Printf("Registration error: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create user")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, user)
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	user, err := s.authService.Login(w, r, req.Email, req.Password)
	if err != nil {
		auth.WriteError(w, http.StatusUnauthorized, "Invalid credentials")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if err := s.authService.Logout(w, r); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to logout")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Logged out successfully"})
}

func (s *Server) handleGetCurrentUser(w http.ResponseWriter, r *http.Request) {
	user, err := s.authService.GetCurrentUser(r)
	if err != nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}

// User handlers
func (s *Server) handleGetUsers(w http.ResponseWriter, r *http.Request) {
	users, err := s.userRepo.GetAll()
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get users")
		return
	}

	auth.WriteJSON(w, http.StatusOK, users)
}

func (s *Server) handleSearchUsers(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	query := r.URL.Query().Get("q")
	if query == "" {
		auth.WriteJSON(w, http.StatusOK, []interface{}{})
		return
	}

	users, err := s.userRepo.SearchUsers(query, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to search users")
		return
	}

	auth.WriteJSON(w, http.StatusOK, users)
}

func (s *Server) handleGetUser(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	user, err := s.userRepo.GetByID(userID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "User not found")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}

func (s *Server) handleUpdateUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	if currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only update own profile")
		return
	}

	contentType := r.Header.Get("Content-Type")
	if contentType != "" && (contentType == "application/json" || contentType[:16] == "application/json") {
		// JSON request (no avatar upload)
		var req struct {
			FirstName string `json:"first_name"`
			LastName  string `json:"last_name"`
			Nickname  string `json:"nickname"`
			AboutMe   string `json:"about_me"`
			IsPublic  bool   `json:"is_public"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		currentUser.FirstName = req.FirstName
		currentUser.LastName = req.LastName
		currentUser.Nickname = &req.Nickname
		currentUser.AboutMe = &req.AboutMe
		currentUser.IsPublic = req.IsPublic
	} else {
		// multipart/form-data (possibly with avatar upload)
		err := r.ParseMultipartForm(10 << 20) // 10MB max memory
		if err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid multipart form")
			return
		}
		firstName := r.FormValue("first_name")
		lastName := r.FormValue("last_name")
		nickname := r.FormValue("nickname")
		aboutMe := r.FormValue("about_me")
		isPublic := r.FormValue("is_public") == "true" || r.FormValue("is_public") == "1"
		currentUser.FirstName = firstName
		currentUser.LastName = lastName
		currentUser.Nickname = &nickname
		currentUser.AboutMe = &aboutMe
		currentUser.IsPublic = isPublic

		file, handler, err := r.FormFile("avatar")
		if err == nil && file != nil {
			defer file.Close()
			// Save avatar to static/uploads/avatars/{userID}_{filename}
			avatarDir := "static/uploads/avatars/"
			if err := os.MkdirAll(avatarDir, 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to create avatar directory")
				return
			}
			avatarFilename := userID + "_" + handler.Filename
			avatarPath := filepath.Join(avatarDir, avatarFilename)
			f, err := os.Create(avatarPath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save avatar")
				return
			}
			defer f.Close()
			if _, err := io.Copy(f, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to write avatar file")
				return
			}
			// Store relative path for serving
			relPath := "/static/uploads/avatars/" + avatarFilename
			currentUser.AvatarPath = &relPath
		}
	}

	if err := s.userRepo.Update(currentUser); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update user")
		return
	}
	auth.WriteJSON(w, http.StatusOK, currentUser)
}

func (s *Server) handleFollowUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	if currentUser.ID == targetUserID {
		auth.WriteError(w, http.StatusBadRequest, "Cannot follow yourself")
		return
	}

	err := s.followerRepo.CreateFollowRequest(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Create notification and real-time event depending on target user's privacy
	targetUser, _ := s.userRepo.GetByID(targetUserID)
	followerName := currentUser.FirstName + " " + currentUser.LastName
	if targetUser != nil && targetUser.IsPublic {
		// Public account: auto-accepted follow -> New Follower
		_ = s.notifRepo.CreateNewFollowerNotification(targetUserID, currentUser.ID, followerName)

		log.Printf("[WS] Sending new_follower to user %s from %s", targetUserID, currentUser.ID)
		wsMsg := websocket.Message{
			Type:        "new_follower",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			SenderName:  followerName,
		}
		if currentUser.AvatarPath != nil {
			wsMsg.SenderAvatar = *currentUser.AvatarPath
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.wsHub.SendToUser(targetUserID, wsBytes)
	} else {
		// Private account: send follow request
		if targetUser != nil {
			_ = s.notifRepo.CreateFollowRequestNotification(targetUserID, currentUser.ID, followerName)
		}

		log.Printf("[WS] Sending follow_request to user %s from %s", targetUserID, currentUser.ID)
		wsMsg := websocket.Message{
			Type:        "follow_request",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			SenderName:  followerName,
		}
		if currentUser.AvatarPath != nil {
			wsMsg.SenderAvatar = *currentUser.AvatarPath
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.wsHub.SendToUser(targetUserID, wsBytes)
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.wsHub.SendToUser(currentUser.ID, msgBytes)
	s.wsHub.SendToUser(targetUserID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request sent"})
}

func (s *Server) handleUnfollowUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	err := s.followerRepo.Unfollow(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Remove any existing notifications related to this relationship
	if s.notifRepo != nil {
		// Best-effort deletes; ignore errors
		_ = s.notifRepo.DeleteByRelatedID(targetUserID, currentUser.ID, "follow_request")
		_ = s.notifRepo.DeleteByRelatedID(targetUserID, currentUser.ID, "new_follower")
	}

	// Notify target user in real time to remove the notifications from UI
	// We send for both possible types to be safe
	for _, nType := range []string{"follow_request", "new_follower"} {
		wsMsg := websocket.Message{
			Type:        "notification_remove",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			Data: map[string]string{
				"notification_type": nType,
				"sender_id":         currentUser.ID,
			},
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.wsHub.SendToUser(targetUserID, wsBytes)
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.wsHub.SendToUser(currentUser.ID, msgBytes)
	s.wsHub.SendToUser(targetUserID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Unfollowed successfully"})
}

func (s *Server) handleGetFollowers(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	followers, err := s.followerRepo.GetFollowers(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get followers")
		return
	}

	auth.WriteJSON(w, http.StatusOK, followers)
}

func (s *Server) handleGetFollowing(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	following, err := s.followerRepo.GetFollowing(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get following")
		return
	}

	auth.WriteJSON(w, http.StatusOK, following)
}

func (s *Server) handleGetUserPosts(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	posts, err := s.postRepo.GetByUserID(userID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get posts")
		return
	}
	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) handleGetUserPostCount(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	count, err := s.postRepo.GetPostCountByUserID(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get post count")
		return
	}
	auth.WriteJSON(w, http.StatusOK, map[string]int{"count": count})
}

// GET /api/users/{id}/follow-requests
func (s *Server) handleGetPendingFollowRequests(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	vars := mux.Vars(r)
	userID := vars["id"]
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only view your own follow requests")
		return
	}
	requests, err := s.followerRepo.GetPendingRequests(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get pending requests")
		return
	}
	auth.WriteJSON(w, http.StatusOK, requests)
}

// POST /api/users/{id}/follow-requests/{followerId}/accept
func (s *Server) handleAcceptFollowRequest(w http.ResponseWriter, r *http.Request) {
	userID := mux.Vars(r)["id"]
	followerID := mux.Vars(r)["followerId"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusUnauthorized, "Not authorized")
		return
	}

	err := s.followerRepo.AcceptFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.wsHub.SendToUser(userID, msgBytes)
	s.wsHub.SendToUser(followerID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request accepted"})
}

// POST /api/users/{id}/follow-requests/{followerId}/decline
func (s *Server) handleDeclineFollowRequest(w http.ResponseWriter, r *http.Request) {
	userID := mux.Vars(r)["id"]
	followerID := mux.Vars(r)["followerId"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusUnauthorized, "Not authorized")
		return
	}

	err := s.followerRepo.DeclineFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.wsHub.SendToUser(userID, msgBytes)
	s.wsHub.SendToUser(followerID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request declined"})
}

func (s *Server) handleGetRelationshipStatus(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	relationship, err := s.followerRepo.GetRelationshipStatus(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get relationship status")
		return
	}

	auth.WriteJSON(w, http.StatusOK, relationship)
}
func (s *Server) handleGetPosts(w http.ResponseWriter, r *http.Request) {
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

	posts, err := s.postRepo.GetFeedForUser(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get posts")
		return
	}
	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) handleCreatePost(w http.ResponseWriter, r *http.Request) {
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
		allowedFollowers = r.Form["allowed_followers"] // multi-select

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

	if err := s.postRepo.Create(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create post")
		return
	}

	// If private, store allowed followers
	if privacy == "private" && len(allowedFollowers) > 0 {
		err := s.postRepo.SetPostAllowedFollowers(post.ID, allowedFollowers)
		if err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to set allowed followers")
			return
		}
	}

	auth.WriteJSON(w, http.StatusCreated, post)
}

func (s *Server) handleGetPost(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	postID := vars["id"]

	currentUser := auth.GetUserFromContext(r)
	userID := ""
	if currentUser != nil {
		userID = currentUser.ID
	}

	post, err := s.postRepo.GetByIDForUser(postID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Post not found")
		return
	}

	auth.WriteJSON(w, http.StatusOK, post)
}

func (s *Server) handleUpdatePost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	postID := vars["id"]

	post, err := s.postRepo.GetByID(postID)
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

	if err := s.postRepo.Update(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update post")
		return
	}

	auth.WriteJSON(w, http.StatusOK, post)
}

func (s *Server) handleDeletePost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	postID := vars["id"]

	post, err := s.postRepo.GetByID(postID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Post not found")
		return
	}

	if post.UserID != currentUser.ID {
		auth.WriteError(w, http.StatusForbidden, "Can only delete own posts")
		return
	}

	if err := s.postRepo.Delete(postID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to delete post")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Post deleted successfully"})
}

func (s *Server) handleCreateComment(w http.ResponseWriter, r *http.Request) {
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

	if err := s.postRepo.CreateComment(comment); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create comment")
		return
	}

	// Get the created comment with user information
	createdComment, err := s.postRepo.GetCommentByID(comment.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to retrieve created comment")
		return
	}

	// Debug log
	log.Printf("Comment created successfully: %s by user: %s", comment.ID, currentUser.ID)

	auth.WriteJSON(w, http.StatusCreated, createdComment)
}

// Group handlers
func (s *Server) handleGetGroups(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Get groups visible to the current user based on following relationships and profile privacy
	groups, err := s.groupRepo.GetVisibleGroups(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get groups")
		return
	}

	auth.WriteJSON(w, http.StatusOK, groups)
}

func (s *Server) handleGetMyGroups(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	groups, err := s.groupRepo.GetByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get groups")
		return
	}

	auth.WriteJSON(w, http.StatusOK, groups)
}

func (s *Server) handleCreateGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Parse multipart form for avatar upload support
	err := r.ParseMultipartForm(10 << 20) // 10 MB limit
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
		return
	}

	name := r.FormValue("name")
	description := r.FormValue("description")

	if name == "" {
		auth.WriteError(w, http.StatusBadRequest, "Group name is required")
		return
	}

	// Check if group name already exists
	existingGroup, err := s.groupRepo.GetByName(name)
	if err == nil && existingGroup != nil {
		auth.WriteError(w, http.StatusBadRequest, "A group with this name already exists")
		return
	}

	group := &groups.Group{
		Name:        name,
		Description: description,
		CreatorID:   currentUser.ID,
	}

	// Handle avatar upload if provided
	file, header, err := r.FormFile("avatar")
	if err == nil {
		defer file.Close()

		// Validate file type
		if !strings.HasPrefix(header.Header.Get("Content-Type"), "image/") {
			auth.WriteError(w, http.StatusBadRequest, "Avatar must be an image file")
			return
		}

		// Create group first to get ID
		if err := s.groupRepo.Create(group); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to create group")
			return
		}

		// Generate unique filename
		ext := filepath.Ext(header.Filename)
		filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)

		// Ensure upload directory exists
		uploadDir := filepath.Join(".", "static", "uploads", "groups", group.ID)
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
		avatarPath := filepath.ToSlash(filepath.Join("/static", "uploads", "groups", group.ID, filename))
		if err := s.groupRepo.UpdateGroupAvatar(group.ID, avatarPath); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to update group avatar")
			return
		}
		group.AvatarPath = &avatarPath
	} else {
		// No avatar provided, create group normally
		if err := s.groupRepo.Create(group); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to create group")
			return
		}
	}

	auth.WriteJSON(w, http.StatusCreated, group)
}

func (s *Server) handleGetGroup(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Group not found")
		return
	}

	// Check if current user is a member (if authenticated)
	currentUser := auth.GetUserFromContext(r)
	if currentUser != nil {
		log.Printf("[DEBUG] Checking membership for user %s in group %s", currentUser.ID, groupID)
		isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
		if err != nil {
			log.Printf("[DEBUG] Error checking membership: %v", err)
			// If there's an error checking membership, assume not a member
			isMember = false
		} else {
			log.Printf("[DEBUG] IsMember result: %v", isMember)
		}

		// Check for pending join request
		hasPendingRequest := false
		if !isMember && currentUser.ID != group.CreatorID {
			existingInvitation, err := s.groupRepo.GetInvitationByUserAndGroup(currentUser.ID, groupID)
			if err == nil && existingInvitation != nil && existingInvitation.Status == "pending" {
				hasPendingRequest = true
			}
		}

		// Always add is_member property to response for authenticated users
		response := map[string]interface{}{
			"id":                  group.ID,
			"name":                group.Name,
			"description":         group.Description,
			"creator_id":          group.CreatorID,
			"avatar_path":         group.AvatarPath,
			"created_at":          group.CreatedAt,
			"creator":             group.Creator,
			"members":             group.Members,
			"member_count":        len(group.Members),
			"is_member":           isMember,
			"is_creator":          currentUser.ID == group.CreatorID,
			"has_pending_request": hasPendingRequest,
		}
		auth.WriteJSON(w, http.StatusOK, response)
		return
	}

	// Fallback for unauthenticated users
	auth.WriteJSON(w, http.StatusOK, group)
}

func (s *Server) handleJoinGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Create join request as invitation
	invitation, err := s.groupRepo.CreateJoinRequest(currentUser.ID, groupID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Get group details for notification
	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Send notification to group creator
	err = s.notifRepo.CreateGroupJoinRequestNotification(
		group.CreatorID,
		groupID,
		group.Name,
		currentUser.FirstName+" "+currentUser.LastName,
	)
	if err != nil {
		log.Printf("Failed to create join request notification: %v", err)
	}

	// Send real-time notification via WebSocket
	notification := map[string]interface{}{
		"type": "join_request",
		"data": map[string]interface{}{
			"invitation_id": invitation.ID,
			"group_id":      groupID,
			"group_name":    group.Name,
			"requester":     currentUser.FirstName + " " + currentUser.LastName,
			"message":       currentUser.FirstName + " " + currentUser.LastName + " requested to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.wsHub.SendToUser(group.CreatorID, notificationBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"message":       "Join request sent!",
		"invitation_id": invitation.ID,
	})
}

func (s *Server) handleCancelJoinRequest(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Get group details to find the creator
	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Cancel the join request
	err = s.groupRepo.CancelJoinRequest(currentUser.ID, groupID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Delete the related notification for the group creator
	err = s.notifRepo.DeleteByRelatedID(group.CreatorID, groupID, "group_join_request")
	if err != nil {
		log.Printf("Failed to delete join request notification: %v", err)
		// Don't fail the request if notification deletion fails
	}

	// Send real-time WebSocket notification to group creator about cancellation
	notification := map[string]interface{}{
		"type": "join_request_cancelled",
		"data": map[string]interface{}{
			"group_id":   group.ID,
			"group_name": group.Name,
			"requester":  currentUser.FirstName + " " + currentUser.LastName,
			"message":    currentUser.FirstName + " " + currentUser.LastName + " cancelled their request to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.wsHub.SendToUser(group.CreatorID, notificationBytes) // Send to group creator

	auth.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Join request cancelled!",
	})
}

func (s *Server) handleLeaveGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is a member of the group
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusBadRequest, "You are not a member of this group")
		return
	}

	// Get group details
	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Prevent group creator from leaving their own group
	if currentUser.ID == group.CreatorID {
		auth.WriteError(w, http.StatusForbidden, "Group creators cannot leave their own group")
		return
	}

	// Remove user from group
	log.Printf("[DEBUG] Removing user %s from group %s", currentUser.ID, groupID)
	err = s.groupRepo.RemoveMember(groupID, currentUser.ID)
	if err != nil {
		log.Printf("[ERROR] Failed to remove user %s from group %s: %v", currentUser.ID, groupID, err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to leave group")
		return
	}
	log.Printf("[DEBUG] Successfully removed user %s from group %s", currentUser.ID, groupID)

	// Clean up any invitation records for this user and group to prevent unique constraint violations
	log.Printf("[DEBUG] Cleaning up invitations for user %s in group %s", currentUser.ID, groupID)
	err = s.groupRepo.CleanupUserInvitations(currentUser.ID, groupID)
	if err != nil {
		// Log the error but don't fail the leave operation since the user is already removed from members
		log.Printf("[ERROR] Failed to cleanup invitations for user %s in group %s: %v", currentUser.ID, groupID, err)
	} else {
		log.Printf("[DEBUG] Successfully cleaned up invitations for user %s in group %s", currentUser.ID, groupID)
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Successfully left the group",
	})
}

func (s *Server) handleInviteToGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	var req struct {
		UserID string `json:"user_id"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.UserID == "" {
		auth.WriteError(w, http.StatusBadRequest, "User ID is required")
		return
	}

	// Check if the current user is a member of the group (and has permission to invite)
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to check group membership")
		return
	}

	if !isMember {
		auth.WriteError(w, http.StatusForbidden, "You must be a member of the group to invite others")
		return
	}

	// Check if the user is already a member
	isAlreadyMember, err := s.groupRepo.IsMember(groupID, req.UserID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to check user membership")
		return
	}

	if isAlreadyMember {
		auth.WriteError(w, http.StatusBadRequest, "User is already a member of this group")
		return
	}

	// Check if there's already a pending invitation
	existingInvite, err := s.groupRepo.GetPendingInvitation(groupID, req.UserID)
	if err == nil && existingInvite != nil {
		auth.WriteError(w, http.StatusBadRequest, "User already has a pending invitation to this group")
		return
	}

	// Create the invitation
	invitation := &groups.GroupInvitation{
		GroupID:   groupID,
		InviterID: currentUser.ID,
		InviteeID: req.UserID,
		Status:    "pending",
	}

	if err := s.groupRepo.CreateInvitation(invitation); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create invitation")
		return
	}

	// Get group info for notification
	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group info")
		return
	}

	// Create notification
	if err := s.notifRepo.CreateGroupInvitationNotification(req.UserID, groupID, group.Name, currentUser.FirstName+" "+currentUser.LastName); err != nil {
		log.Printf("Failed to create invitation notification: %v", err)
	}

	// Send WebSocket notification
	notification := websocket.Message{
		Type: "group_invite",
		Data: map[string]interface{}{
			"group_id":   groupID,
			"group_name": group.Name,
			"inviter":    currentUser.FirstName + " " + currentUser.LastName,
			"message":    currentUser.FirstName + " " + currentUser.LastName + " invited you to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.wsHub.SendToUser(req.UserID, notificationBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation sent successfully"})
}

func (s *Server) handleGetUserInvitations(w http.ResponseWriter, r *http.Request) {
	log.Println("[DEBUG] handleGetUserInvitations called")
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Println("[DEBUG] No user in context - unauthorized")
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	log.Printf("[DEBUG] Getting invitations for user: %s", currentUser.ID)
	invitations, err := s.groupRepo.GetInvitationsByUserID(currentUser.ID)
	if err != nil {
		log.Printf("[DEBUG] Error getting invitations: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get invitations")
		return
	}

	log.Printf("[DEBUG] Returning %d invitations", len(invitations))
	auth.WriteJSON(w, http.StatusOK, invitations)
}

func (s *Server) handleGetUserSentInvitations(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	invitations, err := s.groupRepo.GetSentInvitationsByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get sent invitations")
		return
	}

	auth.WriteJSON(w, http.StatusOK, invitations)
}

func (s *Server) handleAcceptInvitation(w http.ResponseWriter, r *http.Request) {
	log.Printf("handleAcceptInvitation called")

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("No authenticated user found")
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	log.Printf("Authenticated user: %s", currentUser.ID)

	vars := mux.Vars(r)
	invitationID := vars["id"]
	log.Printf("Processing invitation ID: %s", invitationID)

	// Get invitation details to determine if it's a join request or regular invitation
	invitation, err := s.groupRepo.GetInvitationByID(invitationID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Invitation not found")
		return
	}

	// Get group info to determine if current user is the group creator
	group, err := s.groupRepo.GetByID(invitation.GroupID)
	if err != nil {
		log.Printf("Error getting group: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group information")
		return
	}

	// For join requests: inviter wants to join, invitee (current user) is the group creator
	// For regular invitations: inviter invites, invitee (current user) accepts
	if invitation.InviteeID == currentUser.ID && group.CreatorID == currentUser.ID {
		// This is a join request - current user is group creator accepting someone's request to join
		log.Printf("Calling AcceptInvitationAsCreator for join request")
		if err := s.groupRepo.AcceptInvitationAsCreator(invitationID, currentUser.ID); err != nil {
			log.Printf("Error in AcceptInvitationAsCreator: %v", err)
			auth.WriteError(w, http.StatusInternalServerError, "Failed to accept invitation")
			return
		}
		log.Printf("AcceptInvitationAsCreator completed successfully")

		// Send notification to the user who requested to join
		if invitation.InviterID != currentUser.ID {
			// This is a join request - notify the requester that they were accepted
			group, _ := s.groupRepo.GetByID(invitation.GroupID)
			requester, _ := s.userRepo.GetByID(invitation.InviterID)

			// Update existing notification content in place; if none, create one
			content := "Your request to join " + group.Name + " was accepted!"
			if rows, upErr := s.notifRepo.UpdateContentByRelated(invitation.InviterID, invitation.GroupID, "group_join_request", content); upErr != nil {
				log.Printf("Failed to update acceptance notification content: %v", upErr)
			} else if rows == 0 {
				// No existing row; create it
				err = s.notifRepo.CreateGroupJoinStatusNotification(
					invitation.InviterID,
					invitation.GroupID,
					content,
				)
				if err != nil {
					log.Printf("Failed to create acceptance notification: %v", err)
				}
			}

			// Send real-time WebSocket notification to requester
			requesterNotification := map[string]interface{}{
				"type": "join_request_accepted",
				"data": map[string]interface{}{
					"group_id":   group.ID,
					"group_name": group.Name,
					"message":    "Your request to join " + group.Name + " was accepted!",
				},
			}
			requesterNotificationBytes, _ := json.Marshal(requesterNotification)
			s.wsHub.SendToUser(invitation.InviterID, requesterNotificationBytes) // Send to requester

			// Send real-time WebSocket notification to group creator
			creatorNotification := map[string]interface{}{
				"type": "member_joined",
				"data": map[string]interface{}{
					"group_id":   group.ID,
					"group_name": group.Name,
					"member":     requester.FirstName + " " + requester.LastName,
					"message":    requester.FirstName + " " + requester.LastName + " is now a member of " + group.Name,
				},
			}
			creatorNotificationBytes, _ := json.Marshal(creatorNotification)
			s.wsHub.SendToUser(currentUser.ID, creatorNotificationBytes) // Send to group creator
		}
	} else if invitation.InviteeID == currentUser.ID {
		// This is a regular invitation where current user is accepting (not group creator)
		log.Printf("Calling AcceptInvitation for regular invitation")
		if err := s.groupRepo.AcceptInvitation(invitationID, currentUser.ID); err != nil {
			log.Printf("Error in AcceptInvitation: %v", err)
			auth.WriteError(w, http.StatusInternalServerError, "Failed to accept invitation")
			return
		}
		log.Printf("AcceptInvitation completed successfully")
	} else {
		log.Printf("Invalid invitation: current user (%s) is not the invitee (%s)", currentUser.ID, invitation.InviteeID)
		auth.WriteError(w, http.StatusForbidden, "You are not authorized to accept this invitation")
		return
	}

	log.Printf("Invitation acceptance completed successfully")
	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation accepted successfully"})
}

func (s *Server) handleRejectInvitation(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	vars := mux.Vars(r)
	invitationID := vars["id"]

	// Get invitation details to determine if it's a join request or regular invitation
	invitation, err := s.groupRepo.GetInvitationByID(invitationID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Invitation not found")
		return
	}

	// Decline the invitation
	if err := s.groupRepo.DeclineInvitation(invitationID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to reject invitation")
		return
	}

	// Send rejection notification to the user who requested to join
	if invitation.InviteeID == currentUser.ID && invitation.InviterID != currentUser.ID {
		// This is a join request being rejected by the group creator
		group, _ := s.groupRepo.GetByID(invitation.GroupID)

		// Update existing notification content in place; if none, create one
		content := "Your request to join " + group.Name + " was rejected"
		if rows, upErr := s.notifRepo.UpdateContentByRelated(invitation.InviterID, invitation.GroupID, "group_join_request", content); upErr != nil {
			log.Printf("Failed to update rejection notification content: %v", upErr)
		} else if rows == 0 {
			// No existing row; create it
			err = s.notifRepo.CreateGroupJoinStatusNotification(
				invitation.InviterID,
				invitation.GroupID,
				content,
			)
			if err != nil {
				log.Printf("Failed to create rejection notification: %v", err)
			}
		}

		// Send real-time WebSocket notification to requester
		notification := map[string]interface{}{
			"type": "join_request_rejected",
			"data": map[string]interface{}{
				"group_id":   group.ID,
				"group_name": group.Name,
				"message":    "Your request to join " + group.Name + " was rejected",
			},
		}
		notificationBytes, _ := json.Marshal(notification)
		s.wsHub.SendToUser(invitation.InviterID, notificationBytes) // Send to requester
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation rejected successfully"})
}

func (s *Server) handleGetGroupMembers(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	members, err := s.groupRepo.GetMembersByGroupID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group members")
		return
	}

	auth.WriteJSON(w, http.StatusOK, members)
}

func (s *Server) handleGetGroupPosts(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	posts, err := s.postRepo.GetGroupPostsByGroupID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group posts")
		return
	}

	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) handleUpdateGroupAvatar(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Check if user is the group creator
	group, err := s.groupRepo.GetByID(groupID)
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
	if err := s.groupRepo.UpdateGroupAvatar(groupID, avatarPath); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update group avatar")
		return
	}

	// Return updated group with proper response format
	updatedGroup, err := s.groupRepo.GetByID(groupID)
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

func (s *Server) handleCreateGroupPost(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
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

	if err := s.postRepo.CreateGroupPost(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create group post")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, post)
}

// Group message handlers
func (s *Server) handleGetGroupMessages(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusForbidden, "Not a member of this group")
		return
	}

	messages, err := s.groupRepo.GetGroupMessages(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group messages")
		return
	}

	auth.WriteJSON(w, http.StatusOK, messages)
}

func (s *Server) handleSendGroupMessage(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is member of the group
	isMember, err := s.groupRepo.IsMember(groupID, currentUser.ID)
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

	if err := s.groupRepo.CreateGroupMessage(message); err != nil {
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
	group, err := s.groupRepo.GetByID(groupID)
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
	s.wsHub.SendToGroup(groupID, notificationBytes, message.SenderID)
	log.Printf("[DEBUG] Sent group message via SendToGroup to group %s, excluding sender %s", groupID, message.SenderID)

	auth.WriteJSON(w, http.StatusCreated, message)
}

// handleSendMessage handles sending direct messages between individual users
func (s *Server) handleSendMessage(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	var req struct {
		RecipientID string `json:"recipient_id"`
		Content     string `json:"content"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Content == "" {
		auth.WriteError(w, http.StatusBadRequest, "Message content cannot be empty")
		return
	}

	if req.RecipientID == "" {
		auth.WriteError(w, http.StatusBadRequest, "Recipient ID cannot be empty")
		return
	}

	// Create message
	message := &messages.Message{
		SenderID:    currentUser.ID,
		RecipientID: &req.RecipientID,
		Content:     req.Content,
	}

	if err := s.messageRepo.Create(message); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to send message")
		return
	}

	// Get sender info for WebSocket broadcast
	senderName := currentUser.FirstName + " " + currentUser.LastName
	senderAvatar := ""
	if currentUser.AvatarPath != nil {
		senderAvatar = *currentUser.AvatarPath
	}

	// Get recipient info for notification
	recipient, err := s.userRepo.GetByID(req.RecipientID)
	if err != nil {
		log.Printf("Failed to get recipient info: %v", err)
	}

	recipientName := "Someone"
	if recipient != nil {
		recipientName = recipient.FirstName + " " + recipient.LastName
	}

	// Send WebSocket notification to recipient
	// Use type "private_message" to align with frontend listeners
	notification := map[string]interface{}{
		"type":           "private_message",
		"message_id":     message.ID,
		"sender_id":      message.SenderID,
		"sender_name":    senderName,
		"sender_avatar":  senderAvatar,
		"recipient_id":   req.RecipientID,
		"recipient_name": recipientName,
		"content":        message.Content,
		"timestamp":      message.CreatedAt.Unix(),
	}
	log.Printf("[DEBUG] Private message WebSocket - sender_name: '%s', sender_avatar: '%s'", senderName, senderAvatar)
	notificationBytes, _ := json.Marshal(notification)

	// Send to recipient
	s.wsHub.SendToUser(req.RecipientID, notificationBytes)
	// Also send to sender for real-time update
	s.wsHub.SendToUser(currentUser.ID, notificationBytes)

	auth.WriteJSON(w, http.StatusCreated, message)
}

// Notification handlers
func (s *Server) handleGetNotifications(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	notifications, err := s.notifRepo.GetByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get notifications")
		return
	}

	auth.WriteJSON(w, http.StatusOK, notifications)
}

func (s *Server) handleMarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	notificationID := vars["id"]

	if err := s.notifRepo.MarkAsRead(notificationID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to mark notification as read")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Notification marked as read"})
}

func (s *Server) handleMarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	if err := s.notifRepo.MarkAllAsRead(currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to mark notifications as read")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "All notifications marked as read"})
}

// File upload handler
func (s *Server) handleFileUpload(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Parse multipart form
	err := r.ParseMultipartForm(10 << 20) // 10 MB max
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "No file provided")
		return
	}
	defer file.Close()

	// Check file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" {
		auth.WriteError(w, http.StatusBadRequest, "Only JPEG, PNG, and GIF files are allowed")
		return
	}

	// Create uploads directory if it doesn't exist
	uploadDir := "./static/uploads"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create upload directory")
		return
	}

	// Generate unique filename
	filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), header.Filename)
	filepath := filepath.Join(uploadDir, filename)

	// Create file
	dst, err := os.Create(filepath)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create file")
		return
	}
	defer dst.Close()

	// Copy file content
	if _, err := io.Copy(dst, file); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to save file")
		return
	}

	// Return file path
	response := map[string]string{
		"file_path": "/static/uploads/" + filename,
	}

	auth.WriteJSON(w, http.StatusOK, response)
}

// Registration avatar upload handler (no auth required)
func (s *Server) handleRegistrationAvatarUpload(w http.ResponseWriter, r *http.Request) {
	// Parse multipart form
	err := r.ParseMultipartForm(10 << 20) // 10 MB max
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "No file provided")
		return
	}
	defer file.Close()

	// Check file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" {
		auth.WriteError(w, http.StatusBadRequest, "Only JPEG, PNG, and GIF files are allowed")
		return
	}

	// Create uploads directory if it doesn't exist
	uploadDir := "./static/uploads"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create upload directory")
		return
	}

	// Generate unique filename
	filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), header.Filename)
	filepath := filepath.Join(uploadDir, filename)

	// Create file
	dst, err := os.Create(filepath)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create file")
		return
	}
	defer dst.Close()

	// Copy file content
	if _, err := io.Copy(dst, file); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to save file")
		return
	}

	// Return file path
	response := map[string]string{
		"file_path": "/static/uploads/" + filename,
	}

	auth.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) handleGetAllPosts(w http.ResponseWriter, r *http.Request) {
	posts, err := s.postRepo.GetAll()
	if err != nil {
		http.Error(w, "Failed to get all posts", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(posts)
}

func (s *Server) handleIsFollowing(w http.ResponseWriter, r *http.Request) {
	followerID := r.URL.Query().Get("follower")
	followedID := r.URL.Query().Get("followed")
	if followerID == "" || followedID == "" {
		http.Error(w, "Missing follower or followed parameter", http.StatusBadRequest)
		return
	}
	isFollowing, err := s.followerRepo.IsFollowing(followerID, followedID)
	if err != nil {
		http.Error(w, "Error checking follow relationship", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"isFollowing": isFollowing})
}

func (s *Server) handleGetMessages(w http.ResponseWriter, r *http.Request) {
	user1 := r.URL.Query().Get("user1")
	user2 := r.URL.Query().Get("user2")
	if user1 == "" || user2 == "" {
		http.Error(w, "Missing user1 or user2 parameter", http.StatusBadRequest)
		return
	}
	messages, err := s.wsHub.MessageRepo.GetMessagesBetweenUsers(user1, user2)
	if err != nil {
		http.Error(w, "Failed to get messages", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(messages)
}

func (s *Server) handleWebSocket(w http.ResponseWriter, r *http.Request) {
	// 1. Extract session_token from cookies
	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// 2. Look up user ID from session token
	userID, err := s.userRepo.GetUserIDByToken(cookie.Value)
	if err != nil || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// 3. Pass userID to the WebSocket hub
	websocket.ServeWs(s.wsHub, w, r, userID)
}

// Event handlers
func (s *Server) handleGetGroupEvents(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]
	log.Printf("[DEBUG] handleGetGroupEvents called for group: %s", groupID)

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("[ERROR] handleGetGroupEvents: No authenticated user")
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}
	log.Printf("[DEBUG] handleGetGroupEvents: User %s requesting events for group %s", currentUser.ID, groupID)

	// Get events for the group
	events, err := s.groupRepo.GetEventsByGroupID(groupID, currentUser.ID)
	if err != nil {
		log.Printf("[ERROR] handleGetGroupEvents: GetEventsByGroupID failed: %v", err)
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can view events")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get events: "+err.Error())
		return
	}

	log.Printf("[DEBUG] handleGetGroupEvents: Found %d events for group %s", len(events), groupID)
	auth.WriteJSON(w, http.StatusOK, events)
}

func (s *Server) handleCreateGroupEvent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]
	log.Printf("[DEBUG] handleCreateGroupEvent called for group: %s", groupID)

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("[ERROR] handleCreateGroupEvent: No authenticated user")
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: User %s creating event for group %s", currentUser.ID, groupID)

	// Parse request body
	var reqBody struct {
		Title       string   `json:"title"`
		Description string   `json:"description"`
		EventDate   string   `json:"event_date"`
		Options     []string `json:"options"`
	}
	if err := json.NewDecoder(r.Body).Decode(&reqBody); err != nil {
		log.Printf("[ERROR] handleCreateGroupEvent: Failed to decode request body: %v", err)
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: Parsed request body: %+v", reqBody)

	// Parse the datetime-local format and treat it as Bahrain time (UTC+3)
	eventDate, err := time.Parse("2006-01-02T15:04", reqBody.EventDate)
	if err != nil {
		log.Printf("[ERROR] handleCreateGroupEvent: Failed to parse event date '%s': %v", reqBody.EventDate, err)
		auth.WriteError(w, http.StatusBadRequest, "Invalid event date format")
		return
	}
	// Convert to UTC by subtracting 3 hours (Bahrain is UTC+3)
	eventDate = eventDate.Add(-3 * time.Hour)

	req := groups.CreateEventRequest{
		Title:       reqBody.Title,
		Description: reqBody.Description,
		EventDate:   eventDate,
		Options:     reqBody.Options,
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: Converted request: %+v", req)

	// Validate required fields
	if req.Title == "" {
		auth.WriteError(w, http.StatusBadRequest, "Title is required")
		return
	}

	if req.EventDate.IsZero() {
		auth.WriteError(w, http.StatusBadRequest, "Event date is required")
		return
	}

	// Validate event date is in the future
	if req.EventDate.Before(time.Now()) {
		auth.WriteError(w, http.StatusBadRequest, "Event date must be in the future")
		return
	}

	// Validate options
	if len(req.Options) < 2 || len(req.Options) > 4 {
		auth.WriteError(w, http.StatusBadRequest, "Event must have between 2 and 4 options")
		return
	}

	// If no options provided, use defaults
	if len(req.Options) == 0 {
		req.Options = []string{"Going", "Not Going"}
	}

	// Create the event
	event, err := s.groupRepo.CreateEvent(groupID, currentUser.ID, req)
	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can create events")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create event: "+err.Error())
		return
	}

	// Get group information for notifications
	group, err := s.groupRepo.GetByID(groupID)
	if err != nil {
		log.Printf("Failed to get group info for notifications: %v", err)
	} else {
		// Get all group members to notify them about the new event
		members, err := s.groupRepo.GetMembersByGroupID(groupID)
		if err != nil {
			log.Printf("Failed to get group members for event notifications: %v", err)
		} else {
			creatorName := currentUser.FirstName + " " + currentUser.LastName

			// Send notifications to all group members except the creator
			for _, member := range members {
				if member.UserID != currentUser.ID {
					// Create database notification
					err := s.notifRepo.CreateGroupEventNotification(
						member.UserID,
						groupID,
						group.Name,
						req.Title,
						creatorName,
					)
					if err != nil {
						log.Printf("Failed to create event notification for user %s: %v", member.UserID, err)
					}

					// Send real-time WebSocket notification
					notification := map[string]interface{}{
						"type": "group_event",
						"data": map[string]interface{}{
							"group_id":     groupID,
							"group_name":   group.Name,
							"event_title":  req.Title,
							"creator_name": creatorName,
							"message":      creatorName + " in " + group.Name + " made an event \"" + req.Title + "\"",
						},
					}
					notificationBytes, _ := json.Marshal(notification)
					s.wsHub.SendToUser(member.UserID, notificationBytes)
				}
			}
		}
	}

	auth.WriteJSON(w, http.StatusCreated, event)
}

func (s *Server) handleRespondToEvent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["groupId"]
	eventID := vars["eventId"]

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	var err error
	var message string

	if r.Method == "DELETE" {
		// Remove vote
		err = s.groupRepo.RemoveEventResponse(eventID, currentUser.ID)
		message = "Vote removed successfully"
	} else {
		// Add/change vote (POST method)
		// Parse request body
		var req struct {
			OptionID string `json:"option_id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}

		if req.OptionID == "" {
			auth.WriteError(w, http.StatusBadRequest, "Option ID is required")
			return
		}

		// Respond to the event
		err = s.groupRepo.RespondToEvent(eventID, currentUser.ID, req.OptionID)
		message = "Response recorded successfully"
	}

	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can respond to events")
			return
		}
		if err.Error() == "event not found" {
			auth.WriteError(w, http.StatusNotFound, "Event not found")
			return
		}
		if err.Error() == "invalid option ID" || err.Error() == "option does not belong to this event" {
			auth.WriteError(w, http.StatusBadRequest, "Invalid option")
			return
		}
		if err.Error() == "no response found" {
			auth.WriteError(w, http.StatusNotFound, "No response to remove")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to handle event response: "+err.Error())
		return
	}

	// Get updated events to return fresh data
	events, err := s.groupRepo.GetEventsByGroupID(groupID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get updated events: "+err.Error())
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"message": message,
		"events":  events,
	})
}

func (s *Server) handleGetEventVoters(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	eventID := vars["eventId"]

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Get voter details for the event
	voterDetails, err := s.groupRepo.GetEventVoterDetails(eventID, currentUser.ID)
	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can view event results")
			return
		}
		if err.Error() == "event not found" {
			auth.WriteError(w, http.StatusNotFound, "Event not found")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get voter details: "+err.Error())
		return
	}

	auth.WriteJSON(w, http.StatusOK, voterDetails)
}
