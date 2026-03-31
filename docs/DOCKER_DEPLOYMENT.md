# 🐳 Docker Deployment for CraniumIT - PDF Tools

This project includes a complete Docker deployment setup that allows you to deploy the CraniumIT - PDF Tools application on any Docker-enabled machine with minimal effort.

## 📁 Docker Folder Structure

The `docker/` folder contains everything needed for deployment:

```
docker/
├── Dockerfile              # Multi-stage build configuration
├── docker-compose.yml      # Docker Compose orchestration
├── nginx.conf             # Nginx main configuration
├── default.conf.template  # Nginx server configuration
├── docker-entrypoint.sh   # Container startup script
├── .dockerignore          # Build exclusions
├── .env.docker            # Environment configuration
├── deploy.sh              # Linux/Mac deployment script
├── deploy.bat             # Windows deployment script
├── README.md              # Detailed documentation
└── QUICK_START.md         # Quick deployment guide
```

## 🚀 Quick Deployment

### Prerequisites
- Docker installed on your machine
- Docker Compose (optional, but recommended)

### Option 1: Automated Deployment (Easiest)

**Windows:**
```cmd
cd docker
deploy.bat
```

**Linux/Mac:**
```bash
cd docker
chmod +x deploy.sh
./deploy.sh
```

The script will:
1. ✅ Check Docker installation
2. ✅ Prompt for port configuration
3. ✅ Build the Docker image
4. ✅ Start the container
5. ✅ Display access URL

### Option 2: Docker Compose

```bash
cd docker
docker compose up -d --build
```

Access at: `http://localhost:8080`

### Option 3: Manual Docker Commands

```bash
cd docker
docker build -t craniumit-pdf-tools -f Dockerfile ..
docker run -d --name craniumit-pdf-tools -p 8080:80 craniumit-pdf-tools
```

## 🌐 Remote Deployment

### Deploy to Remote Server

1. **Copy the docker folder to your remote server:**
   ```bash
   scp -r docker/ user@remote-server:/path/to/destination/
   ```

2. **SSH into the server:**
   ```bash
   ssh user@remote-server
   cd /path/to/destination/docker
   ```

3. **Run the deployment:**
   ```bash
   chmod +x deploy.sh
   ./deploy.sh
   ```

### Deploy Using Docker Context

```bash
# Create remote context
docker context create remote --docker "host=ssh://user@remote-server"

# Use remote context
docker context use remote

# Deploy
cd docker
docker compose up -d --build

# Switch back to local
docker context use default
```

## ⚙️ Configuration

Edit `docker/.env.docker` to customize:

```bash
# Host port (docker-compose)
HOST_PORT=8080

# Nginx settings
NGINX_PORT=80
NGINX_HOST=localhost

# Optional: AI features
GEMINI_API_KEY=your_api_key_here
```

## 🔧 Management

```bash
# View logs
docker logs -f craniumit-pdf-tools

# Stop/Start/Restart
docker stop craniumit-pdf-tools
docker start craniumit-pdf-tools
docker restart craniumit-pdf-tools

# Remove container
docker rm -f craniumit-pdf-tools

# Rebuild
docker compose down
docker compose up -d --build
```

## 📊 Features

✅ **Multi-stage build** - Optimized image size  
✅ **Nginx web server** - Fast static file serving  
✅ **Health checks** - Automatic container monitoring  
✅ **Auto-restart** - Survives system reboots  
✅ **Environment configuration** - Easy customization  
✅ **Security headers** - Production-ready security  
✅ **Gzip compression** - Faster load times  
✅ **SPA routing** - Proper React Router support  

## 🔒 Security

The Docker setup includes:
- Security headers (X-Frame-Options, CSP, etc.)
- CORS configuration
- Proper cache control
- Health monitoring
- Resource limits (configurable)

For production:
- Use HTTPS with a reverse proxy (Traefik, Nginx Proxy Manager)
- Configure firewall rules
- Use Docker secrets for sensitive data
- Regular image updates

## 📝 Documentation

- **QUICK_START.md** - Fast deployment guide
- **README.md** - Comprehensive documentation
- **This file** - Overview and quick reference

## 🆘 Troubleshooting

**Port already in use:**
```bash
# Change port
docker run -p 3000:80 craniumit-pdf-tools
```

**Container won't start:**
```bash
docker logs craniumit-pdf-tools
docker compose up -d --build --force-recreate
```

**Build fails:**
```bash
docker builder prune
docker build --no-cache -t craniumit-pdf-tools -f docker/Dockerfile .
```

## 📦 What Gets Deployed

The Docker container includes:
- Built React application (static files)
- Nginx web server
- All necessary dependencies
- PWA service worker
- Optimized assets

**Image size:** ~100-150 MB  
**Memory usage:** ~50-100 MB  
**Startup time:** ~3-5 seconds  

## 🎯 Production Recommendations

1. Use Docker Compose for easier management
2. Set up log rotation
3. Configure resource limits
4. Use a reverse proxy for SSL/TLS
5. Implement monitoring (Prometheus, Grafana)
6. Regular backups of configuration
7. Automated updates with Watchtower

## 📄 License

Same as the main CraniumIT - PDF Tools application.

---

**Need help?** Check the detailed documentation in `docker/README.md`
