package server

import (
	"context"
	"log"
	"net/http"
	"social-network/repository"
	"time"
)

func ReverseMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clientIP := GetClientIP(r)
		requestPath := r.URL.Path

		log.Printf("[DEBUG] ReverseMiddleware checking authenticated state for %s %s from %s",
			r.Method, requestPath, clientIP)

		seshCok, err := r.Cookie("session_token")
		if err != nil || seshCok.Value == "" {
			log.Printf("[DEBUG] ReverseMiddleware: No session cookie found for request to %s from %s, proceeding to login page",
				requestPath, clientIP)
			next.ServeHTTP(w, r)
			return
		}

		seshVal := seshCok.Value
		maskedToken := MaskSessionToken(seshVal)

		ctx := context.Background()
		user, err := repository.GetUserBySessionToken(ctx, seshVal)
		if err == nil && user.ID != "" && user.CurrentSession == seshVal {
			log.Printf("[INFO] ReverseMiddleware: Valid session %s found for user %s (ID: %s), redirecting from %s to /home",
				maskedToken, user.Username, user.ID, requestPath)
			http.Redirect(w, r, "/home", http.StatusFound)
			return
		}

		log.Printf("[WARN] ReverseMiddleware: Invalid session %s found in DB from %s, clearing cookie",
			maskedToken, clientIP)
		http.SetCookie(w, &http.Cookie{
			Name:     "session_token",
			Value:    "",
			Path:     "/",
			Expires:  time.Now().Add(-time.Hour),
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		})

		next.ServeHTTP(w, r)
	})
}
