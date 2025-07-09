package database

import (
	"database/sql"
	"io/ioutil"

	_ "github.com/mattn/go-sqlite3"
)

func DataBase() (*sql.DB, error) {
	db, err := sql.Open("sqlite3", "./database/main.db")
	if err != nil {
		return nil, err
	}

	schema, err := ioutil.ReadFile("./database/schema.sql")
	if err != nil {
		return nil, err
	}

	_, err = db.Exec(string(schema))
	if err != nil {
		return nil, err
	}

	// Seed default categories if not present
	row := db.QueryRow("SELECT COUNT(*) FROM categories")
	var count int
	err = row.Scan(&count)
	if err == nil && count == 0 {
		_, err = db.Exec(`INSERT INTO categories (name) VALUES ("Go"), ("JS"), ("SQL"), ("Python")`)
		if err != nil {
			return nil, err
		}
	}

	return db, nil
}
