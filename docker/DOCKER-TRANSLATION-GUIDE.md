# 🐳 Docker Deployment - Translation Sync Guide

## Overview

The Docker deployment automatically handles translation syncing through the build process. Here's how it works:

## 🔄 Automatic Translation Sync in Docker

### Build Process Flow

```
1. Run sync_source script
   ↓
2. Copies all source files (including src/locales)
   ↓
3. Docker build runs
   ↓
4. npm run build executes
   ↓
5. prebuild script syncs translations automatically
   ↓
6. App is built with bundled translations
   ↓
7. Docker image includes offline-ready translations
```

## 📋 Deployment Steps

### Windows

```bash
cd docker
sync_source.bat          # Sync source files
docker-compose up --build -d
```

### Linux/Mac

```bash
cd docker
chmod +x sync_source.sh  # Make executable (first time only)
./sync_source.sh         # Sync source files
docker-compose up --build -d
```

## ✅ What Gets Synced

The `sync_source` scripts copy:

- ✅ **`i18n.ts`** - Updated i18n configuration with bundled translations
- ✅ **`src/locales/`** - All bundled translation files
- ✅ **`public/locales/`** - Source translation files
- ✅ **`scripts/sync-translations.js`** - Translation sync script
- ✅ All other source files

## 🎯 Translation Workflow for Docker

### 1. Update Translations Locally

Edit files in `public/locales/[language]/translation.json`

### 2. Sync Translations

```bash
# In project root
npm run sync-translations
```

### 3. Sync to Docker Folder

```bash
# Windows
cd docker
sync_source.bat

# Linux/Mac
cd docker
./sync_source.sh
```

### 4. Build and Deploy

```bash
docker-compose up --build -d
```

## 🚀 Quick Deploy Command

### Windows

```bash
# From project root
npm run sync-translations && cd docker && sync_source.bat && docker-compose up --build -d
```

### Linux/Mac

```bash
# From project root
npm run sync-translations && cd docker && ./sync_source.sh && docker-compose up --build -d
```

## 📦 What Happens During Docker Build

1. **`sync_source` script** copies all files to `docker/` folder
2. **Dockerfile** copies everything into the build container
3. **`npm ci`** installs dependencies (including `i18next-resources-to-backend`)
4. **`npm run build`** executes:
   - **`prebuild`** script runs automatically
   - **Translations sync** from `public/locales` to `src/locales`
   - **Vite builds** the app with bundled translations
5. **Nginx** serves the built app with offline-ready translations

## 🔍 Verification

After deployment, verify translations work offline:

1. Open the app in a browser
2. Open DevTools → Network tab
3. Switch to offline mode
4. Try changing languages
5. ✅ Should work without network requests!

## 🛠️ Troubleshooting

### Problem: Translations not updating in Docker

**Solution:**
```bash
# 1. Sync translations locally
npm run sync-translations

# 2. Sync to Docker folder
cd docker
sync_source.bat  # or ./sync_source.sh

# 3. Rebuild Docker image
docker-compose up --build -d
```

### Problem: Old i18n.ts in Docker folder

**Solution:**
```bash
# The sync_source script will overwrite it
cd docker
sync_source.bat  # or ./sync_source.sh
```

### Problem: Missing src/locales in Docker

**Solution:**
```bash
# Make sure src/locales exists locally first
npm run sync-translations

# Then sync to Docker
cd docker
sync_source.bat  # or ./sync_source.sh
```

## 📝 Important Notes

1. **Always run `sync_source` before building Docker** - This ensures latest code is used
2. **The `prebuild` script runs automatically** - No manual intervention needed during Docker build
3. **Both `public/locales` and `src/locales` are copied** - Ensures all translation files are available
4. **Offline functionality is built-in** - Translations are bundled in the Docker image

## 🎨 Docker-Specific Files

The following files in the `docker/` folder are automatically synced:

- ✅ `i18n.ts` - Overwritten with latest version
- ✅ `src/` - Entire folder synced (includes `src/locales`)
- ✅ `public/` - Entire folder synced (includes `public/locales`)
- ✅ `scripts/` - Includes `sync-translations.js`

## 🔐 Best Practices

1. **Update translations in main project** (`public/locales`)
2. **Sync locally** (`npm run sync-translations`)
3. **Test locally** (`npm run build && npm run preview`)
4. **Sync to Docker** (`sync_source.bat` or `./sync_source.sh`)
5. **Build Docker image** (`docker-compose up --build -d`)
6. **Verify in production** (test offline functionality)

---

Your Docker deployment is now fully configured to handle offline translations! 🎉
