package server

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"social-network/server/services"
	"time"
)

// LogoutAPI handles POST /api/logout
func LogoutAPI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	clientIP := GetClientIP(r)

	if r.Method != "POST" {
		log.Printf("[WARN] LogoutAPI: Logout attempt with invalid method: %s from %s", r.Method, clientIP)
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"success": false,
			"error":   "Method not allowed",
		})
		return
	}

	log.Printf("[INFO] LogoutAPI: Processing logout request from %s", clientIP)

	// Get session cookie
	sessionCookie, err := r.Cookie("session_token")
	if err != nil {
		log.Printf("[WARN] LogoutAPI: No session cookie found from %s: %v", clientIP, err)
		// Still clear cookie and return success even if no session
		http.SetCookie(w, &http.Cookie{
			Name:     "session_token",
			Value:    "",
			Path:     "/",
			Expires:  time.Now().Add(-time.Hour),
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		})
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"success": true,
			"message": "Logged out successfully",
		})
		return
	}

	// Use your user service to clear the session
	db, err := sql.Open("sqlite3", "./database/main.db")
	if err == nil {
		defer db.Close()
		_ = services.LogoutUserBySession(r.Context(), sessionCookie.Value)
	}

	// Clear session cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    "",
		Path:     "/",
		Expires:  time.Now().Add(-time.Hour),
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})

	log.Printf("[INFO] LogoutAPI: User logged out successfully from %s", clientIP)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Logged out successfully",
	})
}
