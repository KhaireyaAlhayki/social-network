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
│   ├── data/
│   ├── internal/
│   │   ├── auth/
│   │   ├── followers/
│   │   ├── groups/
│   │   ├── messages/
│   │   ├── notifications/
│   │   ├── posts/
│   │   ├── sessions/
│   │   └── users/
│   ├── pkg/
│   │   ├── db/
│   │   └── websocket/
│   ├── static/
│   │   └── uploads/
│   ├── go.mod
│   └── go.sum
├── frontend/
│   ├── app/
│   │   ├── chat/
│   │   ├── dashboard/
│   │   ├── groups/
│   │   ├── login/
│   │   ├── posts/
│   │   ├── profile/
│   │   ├── register/
│   │   └── users/
│   ├── components/
│   ├── lib/
│   │   ├── api/
│   │   └── utils/
│   ├── public/
│   ├── package.json
│   └── package-lock.json
├── scripts/
│   ├── dev.bat
│   └── dev.sh
├── docker-compose.yml
└── README.md
```

## Quick Start

### Using Docker Compose (Recommended)

1. Clone the repository
2. Run the application:
   ```bash
   docker-compose up -d --build
   ```
3. Access the application at `http://localhost:3000`
   - Backend is exposed on `http://localhost:8081`
   - WebSocket endpoint: `ws://localhost:8081/ws`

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
- Built with Next.js App Router (`frontend/app/`)
- Components in `frontend/components/`
- Global styles in `frontend/app/globals.css`
- Providers in `frontend/providers.tsx`

#### Routing and API/static rewrites
- `frontend/next.config.js` rewrites:
  - `/api/:path*` -> `${BACKEND_ORIGIN}/api/:path*`
  - `/static/:path*` -> `${BACKEND_ORIGIN}/static/:path*`
- In Docker, `BACKEND_ORIGIN` is set to `http://backend:8080`, so browser calls to `/api/...` from port 3000 hit the backend container.

#### Axios and sessions
- `frontend/lib/axios.ts` uses `baseURL: ''` and `withCredentials: true` to send cookies on same-site requests like `/api/...`.
- Backend CORS allows origin `http://localhost:3000` with credentials to support session auth.

#### WebSocket configuration
- WS URL resolution (see `frontend/lib/useWebSocket.tsx`):
  1) `NEXT_PUBLIC_WS_URL` (e.g., `ws://localhost:8081/ws`) if set
  2) Else derive from `NEXT_PUBLIC_API_URL` (http -> ws, https -> wss) + `/ws`
  3) Else default to `http://localhost:8080`
- In Docker (`docker-compose.yml`) we set:
  - `NEXT_PUBLIC_API_URL=http://localhost:8081`
  - `NEXT_PUBLIC_WS_URL=ws://localhost:8081/ws`

#### Local (non-Docker) development tips
- Start backend on `:8080`, start frontend with `npm run dev` on `:3000`.
- If backend runs on a different port, set `NEXT_PUBLIC_API_URL` and optionally `NEXT_PUBLIC_WS_URL` in your environment before starting the frontend.

## Testing

```bash
# Backend tests
cd backend
go test ./...

# Frontend tests
cd frontend
npm test
```

## Authors

- Hawra Fadhel Abbas
- Maryam Ali Hasan
- Alya Hasan Aldaka
- Khayria Husain Alhayki

## License

This project is for educational purposes. 