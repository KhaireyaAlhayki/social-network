package models

type User struct {
	ID             string
	FirstName      string
	LastName       string
	Username       string
	Email          string
	Gender         string
	DateOfBirth    string
	Password       string
	Avatar         string // file path or URL to avatar image
	Nickname       string // optional nickname
	AboutMe        string // optional about me/biography
	CurrentSession string // session token for current session
}
