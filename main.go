package main

import (
	// "fmt"
	"log"
	"net/http"
	"social-network/database"
	"social-network/server/websocket"
)

// The SignupAPI, LoginAPI, and LogoutAPI handlers are defined in user_handlers.go in the same package.

func main() {
	// Initialize the database
	db, err := database.DataBase()
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer db.Close()

	// Serve static files (JS, CSS, assets)
	fs := http.FileServer(http.Dir("./static"))
	http.Handle("/static/", http.StripPrefix("/static/", fs))

	// API endpoints
	http.HandleFunc("/api/signup", SignupAPI)
	http.HandleFunc("/api/login", LoginAPI)
	http.HandleFunc("/api/logout", LogoutAPI)
	http.HandleFunc("/ws", websocket.HandleWebSocket)

	// Serve index.html for root and unknown routes (SPA fallback)
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./static/index.html")
	})

	// fmt.Println("Server running at http://localhost:8080")
	log.Println("Server running at http://localhost:8080")
	http.ListenAndServe(":8080", nil)
}
