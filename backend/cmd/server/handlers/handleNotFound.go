package handlers

import (
	"encoding/json"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gorilla/mux"
)

// notFoundTemplate is an inline HTML template for 404/405 pages.
var notFoundTemplate = template.Must(template.New("notfound").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{{.Title}}</title>
  <link rel="icon" href="/favicon.ico" type="image/x-icon" />
  <style>
    :root { color-scheme: light dark; }
    body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; background:#f6f7fb; color:#0f172a; display:flex; min-height:100vh; }
    .wrap { margin:auto; padding:24px; }
    .card { max-width:720px; margin:auto; background:#ffffff; border-radius:22px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25), 0 2px 6px rgba(0,0,0,0.05); padding:36px; border:1px solid #eef2ff; }
    .badge { text-transform:uppercase; letter-spacing:.2em; font-weight:600; font-size:12px; color:#64748b; margin-bottom:10px; display:block; }
    h1 { margin:0 0 8px; font-size:28px; line-height:1.2; }
    .muted { color:#475569; margin:0 0 16px; }
    .actions { display:flex; gap:12px; margin-top:18px; }
    a.btn { text-decoration:none; padding:10px 16px; border-radius:12px; border:1px solid #e2e8f0; color:#0f172a; background:#fff; }
    a.btn.primary { background:#1e3a8a; color:#fff; border-color:#1e3a8a; box-shadow: 0 4px 12px rgba(30,58,138,.3); }
    a.btn:hover { opacity:.95; }
    .icon { width:56px; height:56px; border-radius:16px; background:linear-gradient(135deg,#dde3f7,#f1f5ff); display:flex; align-items:center; justify-content:center; margin-bottom:12px; }
    .icon svg { width:28px; height:28px; color:#334155; }
    code { background:#f1f5f9; padding:2px 6px; border-radius:6px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="8" x2="14" y2="14"/><line x1="14" y1="8" x2="8" y2="14"/></svg>
      </div>
      <span class="badge">Error {{.Status}}</span>
      <h1>{{.Heading}}</h1>
      <p class="muted">{{.Message}}</p>
      <p class="muted">Path: <code>{{.Path}}</code></p>
      <div class="actions">
        <a class="btn primary" href="/">Go to Home</a>
        <a class="btn" href="/">Go Back</a>
      </div>
    </div>
  </div>
</body>
</html>`))

// RegisterNotFound sets global NotFound and MethodNotAllowed handlers that return a styled HTML page.
func RegisterNotFound(router *mux.Router) {
	// 404 handler
	router.NotFoundHandler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusNotFound)
		_ = notFoundTemplate.Execute(w, map[string]any{
			"Title":   "404 • Not Found",
			"Heading": "Page not found",
			"Message": "We couldn't find the page you're looking for.",
			"Path":    r.URL.Path,
			"Status":  http.StatusNotFound,
		})
	})

	// 405 handler
	router.MethodNotAllowedHandler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Content negotiation for API clients vs documents
		if wantsJSON(r) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(http.StatusMethodNotAllowed)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"status":  http.StatusMethodNotAllowed,
				"error":   "Method Not Allowed",
				"message": fmt.Sprintf("The method %s is not allowed for this URL.", r.Method),
				"path":    r.URL.Path,
			})
			return
		}

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = notFoundTemplate.Execute(w, map[string]any{
			"Title":   "405 • Method Not Allowed",
			"Heading": "Method not allowed",
			"Message": template.HTML(template.HTMLEscapeString(fmt.Sprintf("The method %s is not allowed for this URL.", r.Method))),
			"Path":    r.URL.Path,
			"Status":  http.StatusMethodNotAllowed,
		})
	})
}

// RegisterCatchAllNotFound adds a final catch-all route that always responds 404
// for any unmatched path. This ensures no framework up the chain turns missing
// routes into 200s.
func RegisterCatchAllNotFound(router *mux.Router) {
	router.PathPrefix("/").Handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if wantsJSON(r) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(http.StatusNotFound)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"status":  http.StatusNotFound,
				"error":   "Not Found",
				"message": "The requested resource was not found",
				"path":    r.URL.Path,
			})
			return
		}

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusNotFound)
		_ = notFoundTemplate.Execute(w, map[string]any{
			"Title":   "404 • Not Found",
			"Heading": "Page not found",
			"Message": "We couldn't find the page you're looking for.",
			"Path":    r.URL.Path,
			"Status":  http.StatusNotFound,
		})
	}))
}

// wantsJSON returns true if the request prefers JSON (e.g., API calls or fetches)
func wantsJSON(r *http.Request) bool {
    // API namespace should always return JSON
    if strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/api" {
        return true
    }
    accept := r.Header.Get("Accept")
    // Treat empty or generic accept as HTML for browser document navigations
    if accept == "" || strings.Contains(accept, "text/html") {
        return false
    }
    return strings.Contains(accept, "application/json") || strings.Contains(accept, "*/json") || strings.Contains(accept, "*/*")
}
