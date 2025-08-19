package handlers

import(
	"net/http"
	"github.com/gorilla/mux"
	"social-network/internal/auth"
)

func RegisterRoutes (router *mux.Router, server *Server, authService *auth.Service) {
    api := router.PathPrefix("/api").Subrouter()

// Auth routes
	api.HandleFunc("/auth/register", server.HandleRegister).Methods("POST")
	api.HandleFunc("/auth/login", server.HandleLogin).Methods("POST")
	api.HandleFunc("/auth/logout", server.HandleLogout).Methods("POST")
	api.HandleFunc("/auth/me", server.HandleGetCurrentUser).Methods("GET")

	// User routes
	api.HandleFunc("/users", server.HandleGetUsers).Methods("GET")
	api.HandleFunc("/users/search", authService.RequireAuth(server.HandleSearchUsers)).Methods("GET")
	api.HandleFunc("/users/{id}", server.HandleGetUser).Methods("GET")
	api.HandleFunc("/users/{id}", authService.RequireAuth(server.HandleUpdateUser)).Methods("PUT")
	api.HandleFunc("/users/{id}/follow", authService.RequireAuth(server.HandleFollowUser)).Methods("POST")
	api.HandleFunc("/users/{id}/follow", authService.RequireAuth(server.HandleUnfollowUser)).Methods("DELETE")
	api.HandleFunc("/users/{id}/followers", server.HandleGetFollowers).Methods("GET")
	api.HandleFunc("/users/{id}/following", server.HandleGetFollowing).Methods("GET")
	api.HandleFunc("/users/{id}/follow-requests", authService.RequireAuth(server.HandleGetPendingFollowRequests)).Methods("GET")
	api.HandleFunc("/users/{id}/follow-requests/{followerId}/accept", authService.RequireAuth(server.HandleAcceptFollowRequest)).Methods("POST")
	api.HandleFunc("/users/{id}/follow-requests/{followerId}/decline", authService.RequireAuth(server.HandleDeclineFollowRequest)).Methods("POST")
	api.HandleFunc("/users/{id}/relationship", authService.RequireAuth(server.HandleGetRelationshipStatus)).Methods("GET")
	api.HandleFunc("/users/{id}/posts", authService.RequireAuth(server.HandleGetUserPosts)).Methods("GET")
	api.HandleFunc("/users/{id}/posts/count", authService.RequireAuth(server.HandleGetUserPostCount)).Methods("GET")

	// Post routes
	api.HandleFunc("/posts", authService.RequireAuth(server.HandleGetPosts)).Methods("GET")
	api.HandleFunc("/posts", authService.RequireAuth(server.HandleCreatePost)).Methods("POST")
	api.HandleFunc("/posts/{id}", server.HandleGetPost).Methods("GET")
	api.HandleFunc("/posts/{id}", server.HandleUpdatePost).Methods("PUT")
	api.HandleFunc("/posts/{id}", server.HandleDeletePost).Methods("DELETE")
	api.HandleFunc("/posts/{id}/comments", authService.RequireAuth(server.HandleCreateComment)).Methods("POST")

	// Group routes - IMPORTANT: Specific routes MUST come before parameterized routes to prevent conflicts
	api.HandleFunc("/groups", authService.RequireAuth(server.HandleGetGroups)).Methods("GET")
	api.HandleFunc("/groups", authService.RequireAuth(server.HandleCreateGroup)).Methods("POST")
	api.HandleFunc("/groups/my-groups", authService.RequireAuth(server.HandleGetMyGroups)).Methods("GET")
	api.HandleFunc("/groups/invitations", authService.RequireAuth(server.HandleGetUserInvitations)).Methods("GET")
	api.HandleFunc("/groups/invitations/sent", authService.RequireAuth(server.HandleGetUserSentInvitations)).Methods("GET")
	api.HandleFunc("/groups/invitations/{id}/accept", authService.RequireAuth(server.HandleAcceptInvitation)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/invitations/{id}/reject", authService.RequireAuth(server.HandleRejectInvitation)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}", authService.RequireAuth(server.HandleGetGroup)).Methods("GET")
	api.HandleFunc("/groups/{id}/join", authService.RequireAuth(server.HandleJoinGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/join", authService.RequireAuth(server.HandleCancelJoinRequest)).Methods("DELETE", "OPTIONS")
	api.HandleFunc("/groups/{id}/leave", authService.RequireAuth(server.HandleLeaveGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/invite", authService.RequireAuth(server.HandleInviteToGroup)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{id}/avatar", authService.RequireAuth(server.HandleUpdateGroupAvatar)).Methods("PUT", "OPTIONS")
	api.HandleFunc("/groups/{id}/members", authService.RequireAuth(server.HandleGetGroupMembers)).Methods("GET")
	api.HandleFunc("/groups/{id}/posts", authService.RequireAuth(server.HandleGetGroupPosts)).Methods("GET")
	api.HandleFunc("/groups/{id}/posts", authService.RequireAuth(server.HandleCreateGroupPost)).Methods("POST")
	api.HandleFunc("/groups/{id}/messages", authService.RequireAuth(server.HandleGetGroupMessages)).Methods("GET")
	api.HandleFunc("/groups/{id}/messages", authService.RequireAuth(server.HandleSendGroupMessage)).Methods("POST")
	api.HandleFunc("/groups/{id}/events", authService.RequireAuth(server.HandleGetGroupEvents)).Methods("GET")
	api.HandleFunc("/groups/{id}/events", authService.RequireAuth(server.HandleCreateGroupEvent)).Methods("POST", "OPTIONS")
	api.HandleFunc("/groups/{groupId}/events/{eventId}/respond", authService.RequireAuth(server.HandleRespondToEvent)).Methods("POST", "DELETE", "OPTIONS")
	api.HandleFunc("/groups/{groupId}/events/{eventId}/voters", authService.RequireAuth(server.HandleGetEventVoters)).Methods("GET")

	// Notification routes
	api.HandleFunc("/notifications", authService.RequireAuth(server.HandleGetNotifications)).Methods("GET")
	api.HandleFunc("/notifications/{id}/read", authService.RequireAuth(server.HandleMarkNotificationRead)).Methods("PUT")
	api.HandleFunc("/notifications/read-all", authService.RequireAuth(server.HandleMarkAllNotificationsRead)).Methods("PUT")
	api.HandleFunc("/all-posts", server.HandleGetAllPosts).Methods("GET")

	// Message routes
	api.HandleFunc("/messages/history", server.HandleGetMessages).Methods("GET")
	api.HandleFunc("/messages", authService.RequireAuth(server.HandleSendMessage)).Methods("POST")

	// WebSocket route
	router.HandleFunc("/ws", server.HandleWebSocket)
	api.HandleFunc("/follows/isFollowing", server.HandleIsFollowing).Methods("GET")

	// File upload route
	api.HandleFunc("/upload", authService.RequireAuth(server.HandleFileUpload)).Methods("POST")
	api.HandleFunc("/auth/upload-avatar", server.HandleRegistrationAvatarUpload).Methods("POST")

	// Serve static files
	router.PathPrefix("/static/").Handler(http.StripPrefix("/static/", http.FileServer(http.Dir("./static"))))

	// Serve uploaded files
	router.PathPrefix("/uploads/").Handler(http.StripPrefix("/uploads/", http.FileServer(http.Dir("./uploads"))))

	// Serve favicon
	router.HandleFunc("/favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./static/favicon.ico")
	})
}