#!/bin/bash
# Synchronize source code to Docker folder

set -e

echo "[INFO] Synchronizing source code to Docker folder..."

SOURCE_DIR=".."
DEST_DIR="."

# Check execution directory
if [ ! -f "Dockerfile" ]; then
    echo "[ERROR] Please run this script from the docker directory."
    exit 1
fi

echo "[INFO] Syncing Configuration and Root Files..."
cp -f "$SOURCE_DIR/package.json" "$DEST_DIR/"
cp -f "$SOURCE_DIR/package-lock.json" "$DEST_DIR/"
cp -f "$SOURCE_DIR/vite.config.ts" "$DEST_DIR/"
cp -f "$SOURCE_DIR/tsconfig.json" "$DEST_DIR/"
cp -f "$SOURCE_DIR/tailwind.config.js" "$DEST_DIR/"
cp -f "$SOURCE_DIR/postcss.config.js" "$DEST_DIR/"
cp -f "$SOURCE_DIR/index.html" "$DEST_DIR/"
cp -f "$SOURCE_DIR/.env.production" "$DEST_DIR/" 2>/dev/null || true
cp -f "$SOURCE_DIR/.env" "$DEST_DIR/" 2>/dev/null || true
cp -f "$SOURCE_DIR/App.tsx" "$DEST_DIR/"
cp -f "$SOURCE_DIR/index.css" "$DEST_DIR/"
cp -f "$SOURCE_DIR/index.tsx" "$DEST_DIR/"
cp -f "$SOURCE_DIR/i18n.ts" "$DEST_DIR/"
cp -f "$SOURCE_DIR/types.ts" "$DEST_DIR/"
cp -f "$SOURCE_DIR/vite-env.d.ts" "$DEST_DIR/"

# Sync Directories using rsync
# --delete = delete files in dest that don't exist in source
# -a = archive mode (preserves permissions, timestamps, etc.)
# -v = verbose
# --exclude = exclude patterns

EXCLUDE_PATTERNS=(
    "node_modules"
    "dist"
    "dist-ssr"
    ".vscode"
    ".idea"
    ".cache"
    "logs"
    ".git"
    ".gemini"
    ".agent"
    "docker"
    "*.log"
    "*.local"
    ".env"
    ".env.local"
    ".DS_Store"
    "Thumbs.db"
    "*.tmp"
    "*.temp"
)

# Build exclude arguments
EXCLUDE_ARGS=""
for pattern in "${EXCLUDE_PATTERNS[@]}"; do
    EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=$pattern"
done

echo "[INFO] Syncing 'public' folder..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/public/" "$DEST_DIR/public/"

echo "[INFO] Syncing 'components' folder..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/components/" "$DEST_DIR/components/"

echo "[INFO] Syncing 'hooks' folder..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/hooks/" "$DEST_DIR/hooks/"

echo "[INFO] Syncing 'scripts' folder..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/scripts/" "$DEST_DIR/scripts/"

echo "[INFO] Syncing 'services' folder..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/services/" "$DEST_DIR/services/"

echo "[INFO] Syncing 'src' folder (includes bundled translations)..."
rsync -a --delete $EXCLUDE_ARGS "$SOURCE_DIR/src/" "$DEST_DIR/src/"

echo ""
echo "[SUCCESS] Docker folder is now up-to-date with source code."
echo ""
