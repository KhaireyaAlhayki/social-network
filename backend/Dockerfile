FROM golang:1.23-alpine AS builder

RUN apk add --no-cache gcc musl-dev

# Set working directory
WORKDIR /app

# Copy go mod files
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download

# Copy source code
COPY . .

# Build the application
RUN CGO_ENABLED=1 GOOS=linux go build -a -installsuffix cgo -o main ./cmd/server

# Final stage
FROM alpine:latest

# Install ca-certificates for HTTPS requests
RUN apk --no-cache add ca-certificates

# Create app directory
WORKDIR /root/

# Copy the binary from builder stage
COPY --from=builder /app/main .
# Copy migrations into the image
COPY --from=builder /app/pkg/db/migrations/sqlite /root/migrations/sqlite

# Create directories for data and static files
RUN mkdir -p /root/data /root/static/uploads

# Set migrations path environment variable for the app
ENV MIGRATIONS_PATH=/root/migrations/sqlite

# Expose port
EXPOSE 8080

# Run the application
CMD ["./main"]