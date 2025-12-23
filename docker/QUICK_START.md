# 🚀 PDF Gator - Quick Deployment Guide

## For Users Who Want to Deploy Quickly

### Step 1: Copy the Docker Folder
Copy the entire `docker` folder to your remote machine or deployment location.

### Step 2: Run the Deployment Script

**On Windows:**
```cmd
cd docker
deploy.bat
```

**On Linux/Mac:**
```bash
cd docker
chmod +x deploy.sh
./deploy.sh
```

**Using Docker Compose:**
```bash
cd docker
docker compose up -d --build
```

### Step 3: Access Your Application
Open your browser and go to: `http://localhost:8080`

---

## What's Included in the Docker Folder?

✅ **Dockerfile** - Builds your application  
✅ **docker-compose.yml** - Easy orchestration  
✅ **nginx.conf** - Web server configuration  
✅ **deploy.sh / deploy.bat** - Automated deployment scripts  
✅ **.env.docker** - Environment configuration  
✅ **README.md** - Detailed documentation  

---

## Remote Deployment (SSH)

```bash
# 1. Copy docker folder to remote server
scp -r docker/ user@remote-server:/home/user/pdf-gator/

# 2. SSH into the server
ssh user@remote-server

# 3. Navigate and deploy
cd /home/user/pdf-gator/docker
chmod +x deploy.sh
./deploy.sh
```

---

## Common Commands

```bash
# View logs
docker logs -f pdf-gator

# Stop application
docker stop pdf-gator

# Start application
docker start pdf-gator

# Restart application
docker restart pdf-gator

# Remove and rebuild
docker compose down
docker compose up -d --build
```

---

## Troubleshooting

**Port already in use?**
```bash
# Change port in .env.docker
HOST_PORT=3000

# Or specify when running
docker run -p 3000:80 pdf-gator
```

**Container won't start?**
```bash
# Check logs
docker logs pdf-gator

# Rebuild from scratch
docker compose down
docker compose up -d --build --force-recreate
```

---

## That's It! 🎉

Your PDF Gator application is now running in a Docker container and accessible via your browser.

For more details, see the full `README.md` in the docker folder.
