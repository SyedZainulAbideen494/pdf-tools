# Multi-stage build for PDF Gator application
# Stage 1: Build the application
FROM node:20-alpine AS builder

# Update system packages to patch security vulnerabilities (including CVE-2025-60876)
RUN apk update && apk upgrade --no-cache

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy all source files
COPY . .

# Set base path to root for Docker deployment
ENV VITE_BASE_PATH=/

# Build the application
RUN npm run build

# Stage 2: Production server with Nginx
FROM nginx:alpine

# Update system packages to patch security vulnerabilities (including CVE-2025-60876)
RUN apk update && apk upgrade --no-cache && \
    apk add --no-cache gettext

# Remove default nginx config
RUN rm -rf /etc/nginx/conf.d/*

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf
COPY default.conf.template /etc/nginx/templates/default.conf.template

# Copy built application from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy startup script
COPY docker-entrypoint.sh /docker-entrypoint.sh
# Fix windows line endings just in case
RUN sed -i 's/\r$//' /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

# Expose port 80
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# Use custom entrypoint
ENTRYPOINT ["/docker-entrypoint.sh"]

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
