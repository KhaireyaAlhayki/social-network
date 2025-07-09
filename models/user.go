package models

type User struct {
	ID           int
	FirstName    string
	LastName     string
	Username     string
	Email        string
	Gender       string
	DateOfBirth  string
	PasswordHash string
	Avatar       string // file path or URL to avatar image
	Nickname     string // optional nickname
	AboutMe      string // optional about me/biography
}
