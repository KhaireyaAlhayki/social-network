package users

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	FirstName    string    `json:"first_name"`
	LastName     string    `json:"last_name"`
	DateOfBirth  time.Time `json:"date_of_birth"`
	AvatarPath   *string   `json:"avatar_path,omitempty"`
	Nickname     *string   `json:"nickname,omitempty"`
	AboutMe      *string   `json:"about_me,omitempty"`
	IsPublic     bool      `json:"is_public"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Create(user *User) error {
	user.ID = uuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()

	query := `
		INSERT INTO users (id, email, password_hash, first_name, last_name, date_of_birth, avatar_path, nickname, about_me, is_public, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		user.ID, user.Email, user.PasswordHash, user.FirstName, user.LastName,
		user.DateOfBirth, user.AvatarPath, user.Nickname, user.AboutMe, user.IsPublic,
		user.CreatedAt, user.UpdatedAt,
	)

	return err
}

func (r *Repository) GetByID(id string) (*User, error) {
	user := &User{}
	query := `
		SELECT id, email, password_hash, first_name, last_name, date_of_birth, avatar_path, nickname, about_me, is_public, created_at, updated_at
		FROM users WHERE id = ?
	`

	err := r.db.QueryRow(query, id).Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.FirstName, &user.LastName,
		&user.DateOfBirth, &user.AvatarPath, &user.Nickname, &user.AboutMe, &user.IsPublic,
		&user.CreatedAt, &user.UpdatedAt,
	)

	if err != nil {
		return nil, err
	}

	return user, nil
}

func (r *Repository) GetByEmail(email string) (*User, error) {
	user := &User{}
	query := `
		SELECT id, email, password_hash, first_name, last_name, date_of_birth, avatar_path, nickname, about_me, is_public, created_at, updated_at
		FROM users WHERE email = ?
	`

	err := r.db.QueryRow(query, email).Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.FirstName, &user.LastName,
		&user.DateOfBirth, &user.AvatarPath, &user.Nickname, &user.AboutMe, &user.IsPublic,
		&user.CreatedAt, &user.UpdatedAt,
	)

	if err != nil {
		return nil, err
	}

	return user, nil
}

func (r *Repository) Update(user *User) error {
	user.UpdatedAt = time.Now()

	query := `
		UPDATE users 
		SET first_name = ?, last_name = ?, avatar_path = ?, nickname = ?, about_me = ?, is_public = ?, updated_at = ?
		WHERE id = ?
	`

	_, err := r.db.Exec(query,
		user.FirstName, user.LastName, user.AvatarPath, user.Nickname, user.AboutMe, user.IsPublic, user.UpdatedAt, user.ID,
	)

	return err
}

func (r *Repository) GetAll() ([]*User, error) {
	query := `
		SELECT id, email, first_name, last_name, date_of_birth, avatar_path, nickname, about_me, is_public, created_at, updated_at
		FROM users ORDER BY created_at DESC
	`

	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []*User
	for rows.Next() {
		user := &User{}
		err := rows.Scan(
			&user.ID, &user.Email, &user.FirstName, &user.LastName,
			&user.DateOfBirth, &user.AvatarPath, &user.Nickname, &user.AboutMe, &user.IsPublic,
			&user.CreatedAt, &user.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		users = append(users, user)
	}

	return users, nil
}

func HashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(bytes), err
}

func CheckPassword(password, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}

func (r *Repository) CreateSession(userID, token string) error {
	_, err := r.db.Exec(
		"INSERT INTO sessions (id, user_id, token, created_at) VALUES (?, ?, ?, ?)",
		token, userID, token, time.Now(),
	)
	return err
}

func (r *Repository) DeleteSessionByToken(token string) error {
    _, err := r.db.Exec("DELETE FROM sessions WHERE token = ?", token)
    return err
}

func (r *Repository) GetUserIDByToken(token string) (string, error) {
	var userID string
	err := r.db.QueryRow("SELECT user_id FROM sessions WHERE token = ?", token).Scan(&userID)
	return userID, err
}

func (r *Repository) SearchUsers(query string, currentUserID string) ([]*User, error) {
	searchQuery := `
		SELECT id, email, first_name, last_name, date_of_birth, avatar_path, nickname, about_me, is_public, created_at, updated_at
		FROM users 
		WHERE id != ? AND (
			first_name LIKE ? OR 
			last_name LIKE ? OR 
			nickname LIKE ? OR 
			email LIKE ?
		)
		ORDER BY first_name, last_name
		LIMIT 20
	`

	searchTerm := "%" + query + "%"
	rows, err := r.db.Query(searchQuery, currentUserID, searchTerm, searchTerm, searchTerm, searchTerm)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []*User
	for rows.Next() {
		user := &User{}
		err := rows.Scan(
			&user.ID, &user.Email, &user.FirstName, &user.LastName,
			&user.DateOfBirth, &user.AvatarPath, &user.Nickname, &user.AboutMe, &user.IsPublic,
			&user.CreatedAt, &user.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		users = append(users, user)
	}

	return users, nil
}
