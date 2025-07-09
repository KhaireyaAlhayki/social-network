package server

import (
	"context"
	"log"
	"net/http"
	"social-network/repository"
	"strings"
	"time"
)

type ErrorData struct {
	Code    string
	Message string
}

func NewErrorData(code, message string) ErrorData {
	return ErrorData{Code: code, Message: message}
}

func AutherrHandler(w http.ResponseWriter, r *http.Request, errData ErrorData) {
	w.WriteHeader(http.StatusUnauthorized)
	w.Header().Set("Content-Type", "text/plain")
	w.Write([]byte(errData.Message))
}

func AuthMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clientIP := GetClientIP(r)
		requestPath := r.URL.Path

		log.Printf("[INFO] Starting authentication check for request: %s %s from %s", r.Method, requestPath, clientIP)
		log.Printf("[DEBUG] Auth check for request: %s %s from %s", r.Method, requestPath, clientIP)

		sessionCookie, err := r.Cookie("session_token")
		if err != nil {
			log.Printf("[WARN] No session cookie found for request to %s from %s: %v", requestPath, clientIP, err)
			errData := NewErrorData("401", "Authentication Required")
			log.Printf("[INFO] Redirecting to authentication due to missing session cookie for %s from %s", requestPath, clientIP)
			AutherrHandler(w, r, errData)
			return
		}
		log.Printf("[DEBUG] Session cookie retrieved for request to %s from %s", requestPath, clientIP)

		sessionToken := sessionCookie.Value
		maskedToken := MaskSessionToken(sessionToken)

		if sessionToken == "" {
			log.Printf("[WARN] Empty session token for request to %s from %s", requestPath, clientIP)
			http.SetCookie(w, &http.Cookie{
				Name:     "session_token",
				Value:    "",
				Path:     "/",
				Expires:  time.Now().Add(-time.Hour),
				HttpOnly: true,
				SameSite: http.SameSiteStrictMode,
			})
			errData := NewErrorData("401", "Invalid Session")
			log.Printf("[INFO] Redirecting to authentication due to empty session token for %s from %s", requestPath, clientIP)
			AutherrHandler(w, r, errData)
			return
		}
		log.Printf("[DEBUG] Session token %s retrieved for request to %s from %s", maskedToken, requestPath, clientIP)

		ctx := context.Background()
		user, err := repository.GetUserBySessionToken(ctx, sessionToken)
		if err != nil || user.ID == "" || user.CurrentSession != sessionToken {
			log.Printf("[WARN] Invalid session token %s for request to %s from %s", maskedToken, requestPath, clientIP)
			http.SetCookie(w, &http.Cookie{
				Name:     "session_token",
				Value:    "",
				Path:     "/",
				Expires:  time.Now().Add(-time.Hour),
				HttpOnly: true,
				SameSite: http.SameSiteStrictMode,
			})
			errData := NewErrorData("401", "Invalid Session")
			log.Printf("[INFO] Redirecting to authentication due to invalid session token %s for %s from %s", maskedToken, requestPath, clientIP)
			AutherrHandler(w, r, errData)
			return
		}
		log.Printf("[INFO] Session token %s validated for user %s (ID: %s)", maskedToken, user.Username, user.ID)
		log.Printf("[DEBUG] Authentication successful for user %s (ID: %s) accessing %s", user.Username, user.ID, requestPath)
		log.Printf("[INFO] Proceeding to next handler for authenticated request %s %s from %s", r.Method, requestPath, clientIP)
		next.ServeHTTP(w, r)
	})
}

func LoggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		startTime := time.Now()
		clientIP := GetClientIP(r)
		requestPath := r.URL.Path

		next.ServeHTTP(w, r)

		duration := time.Since(startTime)

		// Only log non-static requests
		if !strings.HasPrefix(r.URL.Path, "/static/") && !strings.HasPrefix(r.URL.Path, "/favicon.ico") {
			log.Printf("[INFO] %s - %s %s - %v", clientIP, r.Method, requestPath, duration)
		}
	})
}
