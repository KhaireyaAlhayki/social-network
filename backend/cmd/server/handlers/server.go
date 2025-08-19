package handlers

import (
	"social-network/internal/auth"
	"social-network/internal/followers"
	"social-network/internal/groups"
	"social-network/internal/messages"
	"social-network/internal/notifications"
	"social-network/internal/posts"
	"social-network/internal/users"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/websocket"
)

type Server struct {
	Db           *sqlite.DB
	AuthService  *auth.Service
	UserRepo     *users.Repository
	FollowerRepo *followers.Repository
	PostRepo     *posts.Repository
	GroupRepo    *groups.Repository
	NotifRepo    *notifications.Repository
	MessageRepo  *messages.Repository
	WsHub        *websocket.Hub
}