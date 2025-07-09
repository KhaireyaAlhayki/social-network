package server

import (
	"log"
	"net/http"
)

// MaskSessionToken masks a session token for logging purposes to avoid exposing sensitive information.
func MaskSessionToken(token string) string {
	if len(token) < 12 {
		log.Printf("[WARN] Invalid token format for masking: length %d", len(token))
		return "invalid-token-format"
	}
	return token[:4] + "..." + token[len(token)-4:]
}

// GetClientIP extracts the client IP address from the request.
func GetClientIP(r *http.Request) string {
	if forwarded := r.Header.Get("X-Forwarded-For"); forwarded != "" {
		return forwarded
	}
	return r.RemoteAddr
}
