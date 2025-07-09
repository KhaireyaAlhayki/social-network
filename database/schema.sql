-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    gender TEXT,
    date_of_birth TEXT,
    password_hash TEXT NOT NULL,
    avatar TEXT, -- file path or URL to avatar image
    nickname TEXT, -- optional nickname
    about_me TEXT -- optional about me/biography
);

-- Sessions table
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
);

-- Online status table
CREATE TABLE IF NOT EXISTS online_status (
    user_id INTEGER PRIMARY KEY,
    status TEXT NOT NULL, -- 'online' or 'offline'
    last_seen DATETIME,
    FOREIGN KEY(user_id) REFERENCES users(id)
); 