#!/bin/bash

# PDF Gator - Docker Setup Verification Script
# This script verifies that all required files are present and Docker is ready

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}================================================${NC}"
echo -e "${BLUE}   PDF Gator - Docker Setup Verification${NC}"
echo -e "${BLUE}================================================${NC}"
echo ""

# Check if we're in the docker directory
if [ ! -f "Dockerfile" ]; then
    echo -e "${RED}✗ Error: Dockerfile not found${NC}"
    echo -e "${YELLOW}Please run this script from the docker/ directory${NC}"
    exit 1
fi

echo -e "${GREEN}✓${NC} Running from correct directory"

# Check required files
echo ""
echo "Checking required files..."

FILES=(
    "Dockerfile"
    "docker-compose.yml"
    "nginx.conf"
    "default.conf.template"
    "docker-entrypoint.sh"
    ".dockerignore"
    ".env.docker"
    "deploy.sh"
    "deploy.bat"
    "README.md"
)

MISSING_FILES=0

for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo -e "${GREEN}✓${NC} $file"
    else
        echo -e "${RED}✗${NC} $file (missing)"
        MISSING_FILES=$((MISSING_FILES + 1))
    fi
done

if [ $MISSING_FILES -gt 0 ]; then
    echo ""
    echo -e "${RED}✗ $MISSING_FILES file(s) missing${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}✓${NC} All required files present"

# Check Docker installation
echo ""
echo "Checking Docker installation..."

if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version)
    echo -e "${GREEN}✓${NC} Docker is installed: $DOCKER_VERSION"
else
    echo -e "${RED}✗${NC} Docker is not installed"
    echo -e "${YELLOW}Please install Docker Desktop from: https://www.docker.com/products/docker-desktop${NC}"
    exit 1
fi

# Check Docker Compose
if command -v docker-compose &> /dev/null || docker compose version &> /dev/null 2>&1; then
    if docker compose version &> /dev/null 2>&1; then
        COMPOSE_VERSION=$(docker compose version)
    else
        COMPOSE_VERSION=$(docker-compose --version)
    fi
    echo -e "${GREEN}✓${NC} Docker Compose is available: $COMPOSE_VERSION"
else
    echo -e "${YELLOW}⚠${NC} Docker Compose not found (optional)"
fi

# Check if Docker daemon is running
if docker ps &> /dev/null; then
    echo -e "${GREEN}✓${NC} Docker daemon is running"
else
    echo -e "${RED}✗${NC} Docker daemon is not running"
    echo -e "${YELLOW}Please start Docker Desktop${NC}"
    exit 1
fi

# Check for parent directory files
echo ""
echo "Checking parent directory structure..."

PARENT_FILES=(
    "../package.json"
    "../index.html"
    "../vite.config.ts"
)

for file in "${PARENT_FILES[@]}"; do
    if [ -f "$file" ]; then
        echo -e "${GREEN}✓${NC} $(basename $file)"
    else
        echo -e "${RED}✗${NC} $(basename $file) (missing)"
    fi
done

# Summary
echo ""
echo -e "${BLUE}================================================${NC}"
echo -e "${GREEN}   Setup Verification Complete!${NC}"
echo -e "${BLUE}================================================${NC}"
echo ""
echo "Your Docker setup is ready for deployment!"
echo ""
echo "Next steps:"
echo "  1. Review .env.docker and customize if needed"
echo "  2. Run: ./deploy.sh (Linux/Mac) or deploy.bat (Windows)"
echo "  3. Or use: docker compose up -d --build"
echo ""
echo "For more information, see README.md"
echo ""
