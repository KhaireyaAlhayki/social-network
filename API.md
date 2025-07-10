# Social Network API Documentation

## Base URL
```
http://localhost:8080/api
```

## Authentication

All authenticated endpoints require a valid session cookie. The session is created upon successful login.

### Register User
**POST** `/auth/register`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "1990-01-01",
  "nickname": "johndoe",
  "about_me": "Hello, I'm John!"
}
```

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "1990-01-01T00:00:00Z",
  "nickname": "johndoe",
  "about_me": "Hello, I'm John!",
  "is_public": false,
  "created_at": "2023-01-01T00:00:00Z",
  "updated_at": "2023-01-01T00:00:00Z"
}
```

### Login
**POST** `/auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "1990-01-01T00:00:00Z",
  "nickname": "johndoe",
  "about_me": "Hello, I'm John!",
  "is_public": false,
  "created_at": "2023-01-01T00:00:00Z",
  "updated_at": "2023-01-01T00:00:00Z"
}
```

### Logout
**POST** `/auth/logout`

**Response:**
```json
{
  "message": "Logged out successfully"
}
```

## Users

### Get All Users
**GET** `/users`

**Response:**
```json
[
  {
    "id": "uuid",
    "email": "user@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "date_of_birth": "1990-01-01T00:00:00Z",
    "nickname": "johndoe",
    "about_me": "Hello, I'm John!",
    "is_public": false,
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
]
```

### Get User by ID
**GET** `/users/{id}`

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "1990-01-01T00:00:00Z",
  "nickname": "johndoe",
  "about_me": "Hello, I'm John!",
  "is_public": false,
  "created_at": "2023-01-01T00:00:00Z",
  "updated_at": "2023-01-01T00:00:00Z"
}
```

### Update User
**PUT** `/users/{id}`

**Request Body:**
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "nickname": "johndoe",
  "about_me": "Hello, I'm John!",
  "is_public": true
}
```

### Follow User
**POST** `/users/{id}/follow`

**Response:**
```json
{
  "message": "Follow request sent"
}
```

### Unfollow User
**DELETE** `/users/{id}/follow`

**Response:**
```json
{
  "message": "Unfollowed successfully"
}
```

### Get User Followers
**GET** `/users/{id}/followers`

**Response:**
```json
[
  {
    "id": "uuid",
    "follower_id": "uuid",
    "following_id": "uuid",
    "status": "accepted",
    "created_at": "2023-01-01T00:00:00Z",
    "follower": {
      "id": "uuid",
      "first_name": "John",
      "last_name": "Doe",
      "avatar_path": "/static/uploads/avatar.jpg",
      "is_public": false
    }
  }
]
```

### Get User Following
**GET** `/users/{id}/following`

**Response:**
```json
[
  {
    "id": "uuid",
    "follower_id": "uuid",
    "following_id": "uuid",
    "status": "accepted",
    "created_at": "2023-01-01T00:00:00Z",
    "following": {
      "id": "uuid",
      "first_name": "Jane",
      "last_name": "Smith",
      "avatar_path": "/static/uploads/avatar.jpg",
      "is_public": true
    }
  }
]
```

### Get User Posts
**GET** `/users/{id}/posts`

**Response:**
```json
[
  {
    "id": "uuid",
    "user_id": "uuid",
    "content": "Hello world!",
    "image_path": "/static/uploads/post.jpg",
    "privacy": "public",
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "user": {
      "id": "uuid",
      "first_name": "John",
      "last_name": "Doe",
      "avatar_path": "/static/uploads/avatar.jpg"
    },
    "comments": [
      {
        "id": "uuid",
        "post_id": "uuid",
        "user_id": "uuid",
        "content": "Great post!",
        "created_at": "2023-01-01T00:00:00Z",
        "user": {
          "id": "uuid",
          "first_name": "Jane",
          "last_name": "Smith",
          "avatar_path": "/static/uploads/avatar.jpg"
        }
      }
    ]
  }
]
```

## Posts

### Get Posts Feed
**GET** `/posts`

**Response:**
```json
[
  {
    "id": "uuid",
    "user_id": "uuid",
    "content": "Hello world!",
    "image_path": "/static/uploads/post.jpg",
    "privacy": "public",
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "user": {
      "id": "uuid",
      "first_name": "John",
      "last_name": "Doe",
      "avatar_path": "/static/uploads/avatar.jpg"
    }
  }
]
```

### Create Post
**POST** `/posts`

**Request Body:**
```json
{
  "content": "Hello world!",
  "privacy": "public"
}
```

**Privacy Options:**
- `public`: Visible to everyone
- `almost_private`: Visible only to followers
- `private`: Visible only to selected followers

### Get Post by ID
**GET** `/posts/{id}`

### Create Comment
**POST** `/posts/{id}/comments`

**Request Body:**
```json
{
  "content": "Great post!"
}
```

## Groups

### Get All Groups
**GET** `/groups`

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Tech Enthusiasts",
    "description": "A group for tech lovers",
    "creator_id": "uuid",
    "created_at": "2023-01-01T00:00:00Z",
    "creator": {
      "id": "uuid",
      "first_name": "John",
      "last_name": "Doe",
      "avatar_path": "/static/uploads/avatar.jpg"
    }
  }
]
```

### Create Group
**POST** `/groups`

**Request Body:**
```json
{
  "name": "Tech Enthusiasts",
  "description": "A group for tech lovers"
}
```

### Get Group by ID
**GET** `/groups/{id}`

### Join Group
**POST** `/groups/{id}/join`

**Response:**
```json
{
  "message": "Join request sent"
}
```

### Get Group Members
**GET** `/groups/{id}/members`

### Create Group Post
**POST** `/groups/{id}/posts`

**Request Body:**
```json
{
  "content": "Hello group!"
}
```

### Create Group Event
**POST** `/groups/{id}/events`

**Request Body:**
```json
{
  "title": "Tech Meetup",
  "description": "Let's discuss the latest tech trends",
  "event_date": "2023-12-31T18:00:00Z"
}
```

### Respond to Event
**POST** `/groups/{id}/events/{eventId}/respond`

**Request Body:**
```json
{
  "response": "going"
}
```

**Response Options:**
- `going`
- `not_going`

## Notifications

### Get Notifications
**GET** `/notifications`

**Response:**
```json
[
  {
    "id": "uuid",
    "user_id": "uuid",
    "type": "follow_request",
    "title": "New Follow Request",
    "content": "John Doe wants to follow you",
    "related_id": "uuid",
    "is_read": false,
    "created_at": "2023-01-01T00:00:00Z"
  }
]
```

### Mark Notification as Read
**PUT** `/notifications/{id}/read`

**Response:**
```json
{
  "message": "Notification marked as read"
}
```

### Mark All Notifications as Read
**PUT** `/notifications/read-all`

**Response:**
```json
{
  "message": "All notifications marked as read"
}
```

## File Upload

### Upload File
**POST** `/upload`

**Request:** Multipart form data with file field named "file"

**Supported Formats:** JPEG, PNG, GIF

**Response:**
```json
{
  "file_path": "/static/uploads/filename.jpg"
}
```

## WebSocket

### Connect to WebSocket
**WebSocket URL:** `ws://localhost:8080/ws`

**Message Types:**

1. **Private Message:**
```json
{
  "type": "private_message",
  "content": "Hello!",
  "recipient_id": "uuid"
}
```

2. **Group Message:**
```json
{
  "type": "group_message",
  "content": "Hello group!",
  "group_id": "uuid"
}
```

3. **Typing Indicator:**
```json
{
  "type": "typing",
  "recipient_id": "uuid"
}
```

## Error Responses

All endpoints may return the following error responses:

**400 Bad Request:**
```json
{
  "error": "Invalid request body"
}
```

**401 Unauthorized:**
```json
{
  "error": "Not authenticated"
}
```

**403 Forbidden:**
```json
{
  "error": "Access denied"
}
```

**404 Not Found:**
```json
{
  "error": "Resource not found"
}
```

**500 Internal Server Error:**
```json
{
  "error": "Internal server error"
}
```

## Rate Limiting

Currently, no rate limiting is implemented. In production, consider implementing rate limiting for API endpoints.

## CORS

The API supports CORS for development. In production, configure CORS to only allow requests from your frontend domain. 