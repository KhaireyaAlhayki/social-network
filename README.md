# Social Network

A Facebook-like social network built with Go backend and Next.js frontend.

## Features

- **Authentication**: Registration, login, sessions with cookies
- **Profiles**: Public/private profiles with user information and activity
- **Followers**: Follow/unfollow system with request/accept flow
- **Posts**: Create posts with images/GIFs and privacy settings
- **Groups**: Create groups, invite members, group posts and events
- **Chat**: Real-time private messaging and group chat with WebSocket
- **Notifications**: Real-time notifications for various activities

## Tech Stack

### Backend
- **Language**: Go
- **Database**: SQLite with migrations
- **WebSocket**: Gorilla WebSocket
- **Authentication**: Sessions and cookies
- **Image Handling**: JPEG, PNG, GIF support
- **Container**: Docker

### Frontend
- **Framework**: Next.js
- **Styling**: CSS with responsive design
- **Real-time**: WebSocket client
- **Container**: Docker

## Project Structure

```
social-network/
├── backend/
│   ├── cmd/
│   │   └── server/
│   │       └── main.go
│   ├── internal/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── groups/
│   │   ├── notifications/
│   │   ├── posts/
│   │   ├── profiles/
│   │   └── users/
│   ├── pkg/
│   │   ├── db/
│   │   │   ├── migrations/
│   │   │   │   └── sqlite/
│   │   │   └── sqlite/
│   │   │       └── sqlite.go
│   │   ├── middleware/
│   │   └── websocket/
│   ├── static/
│   ├── Dockerfile
│   └── go.mod
├── frontend/
│   ├── components/
│   ├── pages/
│   ├── public/
│   ├── styles/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Quick Start

### Using Docker Compose (Recommended)

1. Clone the repository
2. Run the application:
   ```bash
   docker-compose up --build
   ```
3. Access the application at `http://localhost:3000`

### Manual Setup

#### Backend
```bash
cd backend
go mod download
go run cmd/server/main.go
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Database Migrations

The application uses SQLite with automatic migrations. The database will be created automatically when the server starts.

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Users & Profiles
- `GET /api/users/:id` - Get user profile
- `PUT /api/users/:id` - Update user profile
- `POST /api/users/:id/follow` - Follow user
- `DELETE /api/users/:id/follow` - Unfollow user

### Posts
- `GET /api/posts` - Get posts feed
- `POST /api/posts` - Create post
- `GET /api/posts/:id` - Get specific post
- `POST /api/posts/:id/comments` - Comment on post

### Groups
- `GET /api/groups` - Get all groups
- `POST /api/groups` - Create group
- `GET /api/groups/:id` - Get group details
- `POST /api/groups/:id/join` - Join group
- `POST /api/groups/:id/events` - Create group event

### Chat
- WebSocket connection at `/ws` for real-time messaging

### Notifications
- `GET /api/notifications` - Get user notifications
- `PUT /api/notifications/:id/read` - Mark notification as read

## Development

### Backend Development
- The backend uses Go modules
- Database migrations are in `backend/pkg/db/migrations/sqlite/`
- WebSocket handling is in `backend/pkg/websocket/`

### Frontend Development
- Built with Next.js
- Components are in `frontend/components/`
- Pages are in `frontend/pages/`
- Styles are in `frontend/styles/`

## Testing

```bash
# Backend tests
cd backend
go test ./...

# Frontend tests
cd frontend
npm test
```

## License

This project is for educational purposes. 