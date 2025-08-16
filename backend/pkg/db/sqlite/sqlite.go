package sqlite

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/golang-migrate/migrate/v4"
	"github.com/golang-migrate/migrate/v4/database/sqlite3"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	_ "github.com/mattn/go-sqlite3"
)

type DB struct {
	*sql.DB
}

func New(databasePath string) (*DB, error) {
	// Ensure the directory exists
	dir := filepath.Dir(databasePath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return nil, fmt.Errorf("failed to create database directory: %w", err)
	}

	// Open database
	db, err := sql.Open("sqlite3", databasePath)
	if err != nil {
		return nil, fmt.Errorf("failed to open database: %w", err)
	}

	// Test the connection
	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	sqliteDB := &DB{db}

	// Run migrations
	if err := sqliteDB.RunMigrations(); err != nil {
		return nil, fmt.Errorf("failed to run migrations: %w", err)
	}

	return sqliteDB, nil
}

func (db *DB) RunMigrations() error {
	driver, err := sqlite3.WithInstance(db.DB, &sqlite3.Config{})
	if err != nil {
		return fmt.Errorf("failed to create migration driver: %w", err)
	}

	// Use MIGRATIONS_PATH env var if set, else calculate from current directory
	migrationsPath := os.Getenv("MIGRATIONS_PATH")
	if migrationsPath == "" {
		// Get the current working directory
		currentDir, err := os.Getwd()
		if err != nil {
			return fmt.Errorf("failed to get current directory: %w", err)
		}

		// If we're in the backend directory, go up one level to project root
		if filepath.Base(currentDir) == "backend" {
			projectRoot := filepath.Dir(currentDir)
			migrationsPath = filepath.Join(projectRoot, "backend", "pkg", "db", "migrations", "sqlite")
		} else {
			// If we're in cmd/server, go up two levels to project root
			projectRoot := filepath.Join(currentDir, "..", "..")
			migrationsPath = filepath.Join(projectRoot, "pkg", "db", "migrations", "sqlite")
		}
	}

	// Convert to file:// URL format for Windows and Unix
	var migrationsURL string
	if filepath.VolumeName(migrationsPath) != "" {
		// Windows: file://C:/path/to/migrations
		migrationsURL = fmt.Sprintf("file://%s", filepath.ToSlash(migrationsPath))
	} else {
		// Unix: file:///path/to/migrations
		migrationsURL = fmt.Sprintf("file:///%s", filepath.ToSlash(migrationsPath))
	}

	log.Printf("Using migrations path: %s", migrationsPath)

	m, err := migrate.NewWithDatabaseInstance(migrationsURL, "sqlite3", driver)
	if err != nil {
		return fmt.Errorf("failed to create migrate instance: %w", err)
	}

	if err := m.Up(); err != nil && err != migrate.ErrNoChange {
		// Attempt automatic recovery from dirty state
		if v, dirty, verr := m.Version(); verr == nil && dirty {
			log.Printf("Dirty database version %d detected. Attempting auto-recovery...", v)
			// Force to previous version to re-run the failed migration
			forceVersion := int(v) - 1
			if forceVersion < 0 {
				forceVersion = 0
			}
			if ferr := m.Force(forceVersion); ferr != nil {
				return fmt.Errorf("failed to recover dirty migration (force to %d): %w", forceVersion, ferr)
			}
			// Retry
			if uerr := m.Up(); uerr != nil && uerr != migrate.ErrNoChange {
				return fmt.Errorf("failed to run migrations after recovery: %w", uerr)
			}
		} else {
			return fmt.Errorf("failed to run migrations: %w", err)
		}
	}

	log.Println("Database migrations completed successfully")
	return nil
}

func (db *DB) Close() error {
	return db.DB.Close()
}
