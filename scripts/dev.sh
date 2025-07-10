#!/bin/bash

# Development script for Social Network
echo "Starting Social Network development environment..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "Error: Docker is not running. Please start Docker and try again."
    exit 1
fi

# Function to cleanup on exit
cleanup() {
    echo "Stopping services..."
    docker-compose down
    exit 0
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM

# Start services
echo "Starting backend and frontend services..."
docker-compose up --build

# Wait for user to stop
echo "Services are running. Press Ctrl+C to stop."
wait 