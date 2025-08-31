# syntax=docker/dockerfile:1.6
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=development
ENV HOST=0.0.0.0
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1
ENV BACKEND_ORIGIN=http://backend:8080
RUN apk add --no-cache curl
COPY package.json package-lock.json* ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]