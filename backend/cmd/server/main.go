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
	"social-network/internal/notifications"
	"social-network/internal/posts"
	"social-network/internal/users"
	"social-network/pkg/db/sqlite"
	"social-network/internal/messages"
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
	api.HandleFunc("/users/{id}/posts", server.handleGetUserPosts).Methods("GET")

	// Post routes
	api.HandleFunc("/posts", authService.RequireAuth(server.handleGetPosts)).Methods("GET")
	api.HandleFunc("/posts", authService.RequireAuth(server.handleCreatePost)).Methods("POST")
	api.HandleFunc("/posts/{id}", server.handleGetPost).Methods("GET")
	api.HandleFunc("/posts/{id}", server.handleUpdatePost).Methods("PUT")
	api.HandleFunc("/posts/{id}", server.handleDeletePost).Methods("DELETE")
	api.HandleFunc("/posts/{id}/comments", authService.RequireAuth(server.handleCreateComment)).Methods("POST")

	// Group routes
	api.HandleFunc("/groups", server.handleGetGroups).Methods("GET")
	api.HandleFunc("/groups", server.handleCreateGroup).Methods("POST")
	api.HandleFunc("/groups/{id}", server.handleGetGroup).Methods("GET")
	api.HandleFunc("/groups/{id}/join", server.handleJoinGroup).Methods("POST")
	api.HandleFunc("/groups/{id}/members", server.handleGetGroupMembers).Methods("GET")
	api.HandleFunc("/groups/{id}/posts", server.handleCreateGroupPost).Methods("POST")
	api.HandleFunc("/groups/{id}/events", server.handleCreateGroupEvent).Methods("POST")
	api.HandleFunc("/groups/{id}/events/{eventId}/respond", server.handleEventResponse).Methods("POST")

	// Notification routes
	api.HandleFunc("/notifications", authService.RequireAuth(server.handleGetNotifications)).Methods("GET")
	api.HandleFunc("/notifications/{id}/read", authService.RequireAuth(server.handleMarkNotificationRead)).Methods("PUT")
	api.HandleFunc("/notifications/read-all", authService.RequireAuth(server.handleMarkAllNotificationsRead)).Methods("PUT")
	api.HandleFunc("/all-posts", server.handleGetAllPosts).Methods("GET")

	// WebSocket route
	router.HandleFunc("/ws", server.handleWebSocket)
	api.HandleFunc("/follows/isFollowing", server.handleIsFollowing).Methods("GET")
	api.HandleFunc("/messages/history", server.handleGetMessages).Methods("GET")

	// File upload route
	api.HandleFunc("/upload", authService.RequireAuth(server.handleFileUpload)).Methods("POST")
	api.HandleFunc("/auth/upload-avatar", server.handleRegistrationAvatarUpload).Methods("POST")

	// Serve static files
	router.PathPrefix("/static/").Handler(http.StripPrefix("/static/", http.FileServer(http.Dir("./static"))))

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
		w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Expose-Headers", "Set-Cookie") // ? Required for cookies
		w.Header().Set("Vary", "Origin")                              // ? Fix for caching issues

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

	// Create notification
	targetUser, _ := s.userRepo.GetByID(targetUserID)
	if targetUser != nil {
		followerName := currentUser.FirstName + " " + currentUser.LastName
		s.notifRepo.CreateFollowRequestNotification(targetUserID, currentUser.ID, followerName)
	}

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
	currentUser := auth.GetUserFromContext(r)
	vars := mux.Vars(r)
	userID := vars["id"]
	followerID := vars["followerId"]
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only accept requests for your own profile")
		return
	}
	err := s.followerRepo.AcceptFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request accepted"})
}

// POST /api/users/{id}/follow-requests/{followerId}/decline
func (s *Server) handleDeclineFollowRequest(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	vars := mux.Vars(r)
	userID := vars["id"]
	followerID := vars["followerId"]
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only decline requests for your own profile")
		return
	}
	err := s.followerRepo.DeclineFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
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
	groups, err := s.groupRepo.GetAll()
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

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	group := &groups.Group{
		Name:        req.Name,
		Description: req.Description,
		CreatorID:   currentUser.ID,
	}

	if err := s.groupRepo.Create(group); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create group")
		return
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

	member := &groups.Member{
		GroupID: groupID,
		UserID:  currentUser.ID,
		Status:  "pending",
	}

	if err := s.groupRepo.AddMember(member); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to join group")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Join request sent"})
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

	var req struct {
		Content string `json:"content"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	post := &groups.Post{
		GroupID: groupID,
		UserID:  currentUser.ID,
		Content: req.Content,
	}

	if err := s.groupRepo.CreatePost(post); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create group post")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, post)
}

func (s *Server) handleCreateGroupEvent(w http.ResponseWriter, r *http.Request) {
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

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		EventDate   string `json:"event_date"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	eventDate, err := time.Parse(time.RFC3339, req.EventDate)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid date format")
		return
	}

	event := &groups.Event{
		GroupID:     groupID,
		Title:       req.Title,
		Description: req.Description,
		EventDate:   eventDate,
		CreatedBy:   currentUser.ID,
	}

	if err := s.groupRepo.CreateEvent(event); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create event")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, event)
}

func (s *Server) handleEventResponse(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	eventID := vars["eventId"]

	var req struct {
		Response string `json:"response"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Response != "going" && req.Response != "not_going" {
		auth.WriteError(w, http.StatusBadRequest, "Response must be 'going' or 'not_going'")
		return
	}

	response := &groups.EventResponse{
		EventID:  eventID,
		UserID:   currentUser.ID,
		Response: req.Response,
	}

	if err := s.groupRepo.CreateEventResponse(response); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create event response")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, response)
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