package main

import (
    "log"
    "net/http"
    "os"
    "social-network/internal/auth"
    "social-network/internal/followers"
	"social-network/internal/groups"
	"social-network/internal/messages"
	"social-network/internal/notifications"
	"social-network/internal/posts"
	"social-network/internal/users"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/websocket"
    "social-network/cmd/server/handlers"

	"github.com/gorilla/mux"
)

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
	server := &handlers.Server{
		Db:           db,
		AuthService:  authService,
		UserRepo:     userRepo,
		FollowerRepo: followerRepo,
		PostRepo:     postRepo,
		GroupRepo:    groupRepo,
		NotifRepo:    notifRepo,
		MessageRepo:  messageRepo,
		WsHub:       wsHub,
	}

	// Create router
	router := mux.NewRouter()

	// CORS middleware
	router.Use(Cors)

	handlers.RegisterRoutes(router, server, authService)

	// Register centralized NotFound/MethodNotAllowed HTML handlers
	handlers.RegisterNotFound(router)

	// Root handler - redirect to API or serve frontend
	router.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// Serve a simple welcome page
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
	})

    // NotFound/MethodNotAllowed are already set globally; no catch-all route needed

	// Start server
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on port %s", port)
	log.Printf("Open http://localhost:%s in your browser", port)
	log.Fatal(http.ListenAndServe(":"+port, Cors(router)))
}

func Cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Set CORS headers for all requests
		origin := r.Header.Get("Origin")
		if origin == "http://localhost:3000" || origin == "http://localhost:3001" || origin == "http://127.0.0.1:3000" {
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