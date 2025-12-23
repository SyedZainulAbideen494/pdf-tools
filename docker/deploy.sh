#!/bin/bash

# PDF Gator - Docker Deployment Script
# This script builds and deploys the PDF Gator application using Docker

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
IMAGE_NAME="pdf-gator"
CONTAINER_NAME="pdf-gator"
DEFAULT_PORT="8080"

echo -e "${BLUE}================================================${NC}"
echo -e "${BLUE}   PDF Gator - Docker Deployment Script${NC}"
echo -e "${BLUE}================================================${NC}"
echo ""

# Function to print colored messages
print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed. Please install Docker first."
    exit 1
fi

print_success "Docker is installed"

# Check if Docker Compose is available
if command -v docker-compose &> /dev/null || docker compose version &> /dev/null 2>&1; then
    print_success "Docker Compose is available"
    USE_COMPOSE=true
else
    print_warning "Docker Compose not found. Will use docker build/run commands."
    USE_COMPOSE=false
fi

# Get the script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo ""
print_info "Project root: $PROJECT_ROOT"
print_info "Docker files: $SCRIPT_DIR"
echo ""

# Ask for port
read -p "Enter port to expose (default: $DEFAULT_PORT): " PORT
PORT=${PORT:-$DEFAULT_PORT}

# Stop and remove existing container if it exists
if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    print_info "Stopping existing container..."
    docker stop $CONTAINER_NAME 2>/dev/null || true
    print_info "Removing existing container..."
    docker rm $CONTAINER_NAME 2>/dev/null || true
    print_success "Cleaned up existing container"
fi

# Build and run based on available tools
if [ "$USE_COMPOSE" = true ]; then
    print_info "Building and starting with Docker Compose..."
    cd "$SCRIPT_DIR"
    
    # Export environment variables for docker-compose
    export HOST_PORT=$PORT
    
    # Use docker compose or docker-compose based on what's available
    if docker compose version &> /dev/null 2>&1; then
        docker compose up -d --build
    else
        docker-compose up -d --build
    fi
    
    print_success "Container started with Docker Compose"
else
    print_info "Building Docker image..."
    docker build -t $IMAGE_NAME -f "$SCRIPT_DIR/Dockerfile" "$PROJECT_ROOT"
    print_success "Image built successfully"
    
    print_info "Starting container..."
    docker run -d \
        --name $CONTAINER_NAME \
        -p $PORT:80 \
        --restart unless-stopped \
        --env-file "$SCRIPT_DIR/.env.docker" \
        $IMAGE_NAME
    
    print_success "Container started successfully"
fi

# Wait a moment for the container to start
sleep 3

# Check if container is running
if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo ""
    echo -e "${GREEN}================================================${NC}"
    echo -e "${GREEN}   Deployment Successful!${NC}"
    echo -e "${GREEN}================================================${NC}"
    echo ""
    echo -e "📍 Access your application at: ${BLUE}http://localhost:$PORT${NC}"
    echo ""
    echo "Useful commands:"
    echo "  • View logs:        docker logs -f $CONTAINER_NAME"
    echo "  • Stop container:   docker stop $CONTAINER_NAME"
    echo "  • Start container:  docker start $CONTAINER_NAME"
    echo "  • Remove container: docker rm -f $CONTAINER_NAME"
    echo ""
else
    print_error "Container failed to start. Check logs with: docker logs $CONTAINER_NAME"
    exit 1
fi
