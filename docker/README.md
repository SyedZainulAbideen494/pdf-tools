# PDF Gator - Docker Deployment Guide

This folder contains everything needed to deploy the PDF Gator application using Docker on any machine.

## 📦 What's Included

- `Dockerfile` - Multi-stage Docker build configuration
- `docker-compose.yml` - Docker Compose orchestration file
- `nginx.conf` - Nginx main configuration
- `default.conf.template` - Nginx server configuration template
- `docker-entrypoint.sh` - Container startup script
- `.dockerignore` - Files to exclude from Docker build
- `.env.docker` - Environment configuration template
- `deploy.sh` - Automated deployment script for Linux/Mac
- `deploy.bat` - Automated deployment script for Windows
- `README.md` - This file

## 🚀 Quick Start

### Prerequisites

- Docker installed on your machine
- Docker Compose (optional, but recommended)

### Option 1: Automated Deployment (Recommended)

#### On Windows:
```bash
cd docker
deploy.bat
```

#### On Linux/Mac:
```bash
cd docker
chmod +x deploy.sh
./deploy.sh
```

The script will:
1. Check if Docker is installed
2. Ask for the port to expose (default: 8080)
3. Build the Docker image
4. Start the container
5. Display the access URL

### Option 2: Using Docker Compose

```bash
cd docker

# Edit .env.docker if needed to customize settings
# Then run:
docker compose up -d --build

# Or if using older docker-compose:
docker-compose up -d --build
```

Access the application at: `http://localhost:8080`

### Option 3: Manual Docker Commands

```bash
cd docker

# Build the image
docker build -t pdf-gator -f Dockerfile ..

# Run the container
docker run -d \
  --name pdf-gator \
  -p 8080:80 \
  --restart unless-stopped \
  --env-file .env.docker \
  pdf-gator
```

Access the application at: `http://localhost:8080`

## ⚙️ Configuration

### Environment Variables

Edit `.env.docker` to customize:

```bash
# Port to expose on host machine (docker-compose only)
HOST_PORT=8080

# Nginx configuration
NGINX_PORT=80
NGINX_HOST=localhost

# Optional: Gemini API Key for AI features
GEMINI_API_KEY=your_api_key_here
```

### Custom Port

To use a different port:

**With deployment scripts:**
- The script will prompt you for the port

**With Docker Compose:**
```bash
# Edit .env.docker and change HOST_PORT
HOST_PORT=3000 docker compose up -d
```

**With manual Docker:**
```bash
docker run -d --name pdf-gator -p 3000:80 pdf-gator
```

## 🔧 Management Commands

### View Logs
```bash
docker logs -f pdf-gator
```

### Stop Container
```bash
docker stop pdf-gator
```

### Start Container
```bash
docker start pdf-gator
```

### Restart Container
```bash
docker restart pdf-gator
```

### Remove Container
```bash
docker stop pdf-gator
docker rm pdf-gator
```

### Remove Image
```bash
docker rmi pdf-gator
```

### Rebuild and Restart
```bash
# With Docker Compose
docker compose down
docker compose up -d --build

# Manual
docker stop pdf-gator
docker rm pdf-gator
docker build -t pdf-gator -f Dockerfile ..
docker run -d --name pdf-gator -p 8080:80 pdf-gator
```

## 🌐 Remote Deployment

### Deploy to Remote Docker Host

1. **Copy the entire `docker` folder to the remote machine:**
   ```bash
   # Using scp
   scp -r docker/ user@remote-host:/path/to/destination/
   
   # Or using rsync
   rsync -avz docker/ user@remote-host:/path/to/destination/docker/
   ```

2. **SSH into the remote machine:**
   ```bash
   ssh user@remote-host
   ```

3. **Navigate to the docker folder and run the deployment script:**
   ```bash
   cd /path/to/destination/docker
   
   # On Linux/Mac
   chmod +x deploy.sh
   ./deploy.sh
   
   # Or use Docker Compose
   docker compose up -d --build
   ```

### Deploy Using Docker Context (Advanced)

```bash
# Create a context for the remote Docker host
docker context create remote-host --docker "host=ssh://user@remote-host"

# Use the remote context
docker context use remote-host

# Deploy using docker-compose
cd docker
docker compose up -d --build

# Switch back to local context
docker context use default
```

## 🔒 Security Considerations

1. **HTTPS**: For production, use a reverse proxy (like Traefik or Nginx Proxy Manager) with SSL certificates
2. **API Keys**: Never commit real API keys. Use environment variables or Docker secrets
3. **Firewall**: Ensure only necessary ports are exposed
4. **Updates**: Regularly rebuild images to get security updates

## 🐛 Troubleshooting

### Container won't start
```bash
# Check logs
docker logs pdf-gator

# Check if port is already in use
netstat -an | grep 8080  # Linux/Mac
netstat -an | findstr 8080  # Windows
```

### Build fails
```bash
# Clean Docker cache and rebuild
docker builder prune
docker build --no-cache -t pdf-gator -f Dockerfile ..
```

### Application not accessible
```bash
# Check if container is running
docker ps

# Check container health
docker inspect pdf-gator | grep -A 10 Health

# Test from inside container
docker exec -it pdf-gator wget -O- http://localhost/
```

### Permission issues on Linux
```bash
# Make scripts executable
chmod +x deploy.sh docker-entrypoint.sh
```

## 📊 Resource Usage

Typical resource usage:
- **Image Size**: ~100-150 MB (compressed)
- **Memory**: ~50-100 MB (idle)
- **CPU**: Minimal (spikes during PDF processing)

## 🎯 Production Recommendations

1. **Use Docker Compose** for easier management
2. **Set up health checks** (already included)
3. **Configure log rotation**:
   ```bash
   docker run -d \
     --log-driver json-file \
     --log-opt max-size=10m \
     --log-opt max-file=3 \
     pdf-gator
   ```
4. **Use a reverse proxy** for SSL/TLS
5. **Set resource limits**:
   ```yaml
   # In docker-compose.yml
   deploy:
     resources:
       limits:
         cpus: '1'
         memory: 512M
   ```

## 📝 Notes

- The application runs entirely in the browser, so most processing happens client-side
- The Docker container serves static files via Nginx
- No backend server is required for core functionality
- API keys (if used) are embedded during build time or passed as environment variables

## 🆘 Support

If you encounter issues:
1. Check the logs: `docker logs pdf-gator`
2. Verify Docker is running: `docker ps`
3. Ensure ports are not in use: `netstat -an | grep 8080`
4. Try rebuilding: `docker compose up -d --build --force-recreate`

## 📄 License

Same as the main PDF Gator application.
