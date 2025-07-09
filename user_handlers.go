package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"social-network/server/services"
)

type LoginRequest struct {
	UsernameOrEmail string `json:"usernameOrEmail"`
	Password        string `json:"password"`
}

func SignupAPI(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}

	var req services.SignupRequest
	contentType := r.Header.Get("Content-Type")
	if contentType != "" && (contentType == "multipart/form-data" || len(contentType) > 19 && contentType[:19] == "multipart/form-data") {
		err := r.ParseMultipartForm(10 << 20) // 10MB max
		if err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		// Parse fields
		req.FirstName = r.FormValue("firstName")
		req.LastName = r.FormValue("lastName")
		req.Username = r.FormValue("username")
		req.Email = r.FormValue("email")
		req.Gender = r.FormValue("gender")
		req.DateOfBirth = r.FormValue("dateOfBirth")
		req.Password = r.FormValue("password")
		req.Nickname = r.FormValue("nickname")
		req.AboutMe = r.FormValue("aboutMe")
		// Handle avatar upload
		file, handler, err := r.FormFile("avatar")
		if err == nil && handler != nil {
			defer file.Close()
			avatarPath := "static/uploads/" + handler.Filename
			out, err := os.Create(avatarPath)
			if err == nil {
				defer out.Close()
				_, err = io.Copy(out, file)
				if err == nil {
					req.Avatar = "/" + avatarPath // public path
				}
			}
		}
	} else {
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
	}
	user, err := services.RegisterUser(context.Background(), req)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"user": user, "redirect": "/home"})
}

func LoginAPI(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	user, err := services.AuthenticateUser(context.Background(), req.UsernameOrEmail, req.Password)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}

func LogoutAPI(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	// TODO: Read session cookie, delete session, respond with success
	w.WriteHeader(http.StatusOK)
}
